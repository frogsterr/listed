// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'

it('upgrades the original schema and preserves anonymous review/vote flows without public catalog writes', async () => {
  const db = new PGlite()
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;')
    for (const migration of ['001_initial', '002_rls', '003_rpc']) {
      await db.exec(readFileSync(`supabase/migrations/${migration}.sql`, 'utf8').replace('create extension if not exists "pgcrypto";', ''))
    }
    await db.exec('GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;')
    await db.exec(readFileSync('supabase/upgrade-production.sql', 'utf8'))
    const cls = (await db.query<{ id: string }>("INSERT INTO classes (title, semester) VALUES ('Test', 'Fall 2026') RETURNING id")).rows[0].id
    await db.exec('SET ROLE anon')
    await expect(db.exec("INSERT INTO professors (name) VALUES ('spam')")).rejects.toThrow(/permission denied/)
    const review = (await db.query<{ id: string }>('INSERT INTO reviews (class_id, overall_rating, workload_rating, semester) VALUES ($1, 5, 3, $2) RETURNING id', [cls, 'Fall 2026'])).rows[0].id
    await expect(db.query('UPDATE reviews SET overall_rating = 1 WHERE id = $1', [review])).rejects.toThrow(/permission denied/)
    await expect(db.query('INSERT INTO reviews (class_id, overall_rating, workload_rating, semester, helpful_count) VALUES ($1, 5, 3, $2, 100)', [cls, 'Fall 2026'])).rejects.toThrow(/row-level security/)
    for (const fn of ['increment_helpful_count', 'increment_unhelpful_count']) {
      expect((await db.query(`SELECT ${fn}($1, 'voter') AS vote`, [review])).rows).toEqual([{ vote: { already_voted: false } }])
      expect((await db.query(`SELECT ${fn}($1, 'voter') AS vote`, [review])).rows).toEqual([{ vote: { already_voted: true } }])
      await expect(db.query(`SELECT ${fn}($1, '')`, [review])).rejects.toThrow(/invalid voter/)
    }
    expect((await db.query('SELECT helpful_count, unhelpful_count FROM reviews WHERE id = $1', [review])).rows).toEqual([{ helpful_count: 1, unhelpful_count: 1 }])

    // Apply the upgrade with a real class review and votes already in place.
    await db.exec('RESET ROLE')
    await db.exec(readFileSync('supabase/migrations/010_professor_reviews.sql', 'utf8'))
    const prof = (await db.query<{ id: string }>("INSERT INTO professors (name) VALUES ('Test') RETURNING id")).rows[0].id
    await db.exec('SET ROLE anon')
    expect((await db.query('SELECT class_id, professor_id, workload_rating, helpful_count FROM reviews WHERE id = $1', [review])).rows)
      .toEqual([{ class_id: cls, professor_id: null, workload_rating: 3, helpful_count: 1 }])

    const insert = (classId: string | null, professorId: string | null, workload: number | null, votes = 0) =>
      db.query<{ id: string }>(`
        INSERT INTO reviews (class_id, professor_id, overall_rating, workload_rating, semester, helpful_count)
        VALUES ($1, $2, 4, $3, 'Fall 2026', $4) RETURNING id
      `, [classId, professorId, workload, votes])
    await expect(insert(null, null, null)).rejects.toThrow(/reviews_one_target/)
    await expect(insert(cls, prof, 2)).rejects.toThrow(/reviews_one_target/)
    await expect(insert(cls, null, null)).rejects.toThrow(/reviews_class_workload/)
    await expect(insert(null, prof, 2)).rejects.toThrow(/reviews_class_workload/)
    await expect(insert(null, cls, null)).rejects.toThrow(/foreign key/)
    await expect(insert(null, prof, null, 100)).rejects.toThrow(/row-level security/)
    await insert(cls, null, 3)
    const direct = (await insert(null, prof, null)).rows[0].id
    await expect(db.query('UPDATE reviews SET overall_rating = 1 WHERE id = $1', [direct])).rejects.toThrow(/permission denied/)
    for (const fn of ['increment_helpful_count', 'increment_unhelpful_count']) {
      await db.query(`SELECT ${fn}($1, 'voter')`, [direct])
      await db.query(`SELECT ${fn}($1, 'voter')`, [direct])
    }
    await db.exec('RESET ROLE; SET ROLE service_role')
    await db.query('DELETE FROM classes WHERE id = $1', [cls])
    expect((await db.query('SELECT id, professor_id, helpful_count, unhelpful_count FROM reviews')).rows)
      .toEqual([{ id: direct, professor_id: prof, helpful_count: 1, unhelpful_count: 1 }])
    await db.query('DELETE FROM professors WHERE id = $1', [prof])
    await db.exec('RESET ROLE')
    expect((await db.query('SELECT * FROM review_downvotes')).rows).toEqual([])
    expect((await db.query('SELECT * FROM reviews')).rows).toEqual([])
    expect((await db.query('SELECT * FROM review_votes')).rows).toEqual([])
  } finally { await db.close() }
}, 20000)
