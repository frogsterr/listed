import { createClient } from '@/lib/supabase/server'
import type { ProfessorWithStats } from '@/lib/types'

// Directory and home rankings must use the same review-weighted averages.
export async function professorsWithStats(): Promise<ProfessorWithStats[]> {
  const supabase = await createClient()
  const [professors, reviews] = await Promise.all([
    supabase.from('professors').select('*').order('name'),
    supabase.from('reviews')
      .select('overall_rating, professor_id, class:classes(professor_id, instructors:class_professors(professor_id))'),
  ])
  if (professors.error || reviews.error) throw new Error('Unable to load professor ratings')

  const stats = new Map<string, { sum: number; count: number }>()
  for (const review of reviews.data) {
    const cls = review.class as unknown as { professor_id: string | null; instructors: { professor_id: string }[] } | null
    const ids = review.professor_id
      ? [review.professor_id]
      : new Set([cls?.professor_id, ...(cls?.instructors ?? []).map(i => i.professor_id)])
    for (const id of ids) {
      if (!id) continue
      const aggregate = stats.get(id) ?? { sum: 0, count: 0 }
      aggregate.sum += review.overall_rating
      aggregate.count++
      stats.set(id, aggregate)
    }
  }

  return professors.data.map(professor => {
    const rating = stats.get(professor.id)
    return {
      ...professor,
      avg_overall: rating ? rating.sum / rating.count : 0,
      review_count: rating?.count ?? 0,
    }
  })
}
