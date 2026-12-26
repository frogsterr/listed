import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createClient as supabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import ProfessorDetailPage from '@/app/professors/[id]/page'
import { professorsWithStats } from '@/lib/professor-stats'
import ReviewModal from '@/components/ReviewModal'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const professor = { id: 'p1', name: 'Test Professor' }
const params = Promise.resolve({ id: professor.id })
const requests: URL[] = []
const writes: { path: string; body: unknown }[] = []
const rows: Record<string, unknown> = {}
const button = (name: string | RegExp) => screen.getByRole('button', { name })

// jsdom has dialog elements but lacks the native modal methods.
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  vi.clearAllMocks()
  requests.length = writes.length = 0
  Object.assign(rows, { professors: professor, class_professors: [], classes: [], reviews: [] })
  // Exercise the real query builder, server actions and UI without contacting Supabase.
  const client = supabaseClient('https://example.test', 'test', {
    auth: { persistSession: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input))
        const table = url.pathname.split('/').pop()!
        requests.push(url)
        if (init?.method === 'POST') {
          writes.push({ path: table, body: JSON.parse(String(init.body)) })
          return Response.json({ already_voted: false })
        }
        return Response.json(rows[table])
      },
    },
  })
  vi.mocked(createClient).mockResolvedValue(client)
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

it('lets a student review a professor with no listed classes, without a workload', async () => {
  render(await ProfessorDetailPage({ params }))
  expect(requests.at(-1)?.searchParams.get('or')).toBe('(professor_id.eq.p1)')
  fireEvent.click(button('Review this professor'))
  expect(screen.getByRole('dialog', { name: 'Review Test Professor' })).toBeInTheDocument()
  fireEvent(screen.getByRole('dialog'), new Event('cancel'))
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(button('Review this professor'))
  expect(screen.queryByText('Workload')).toBeNull()
  expect(screen.queryByText('Class Vibe')).toBeNull()
  fireEvent.click(button('Submit Review'))
  expect(screen.getByRole('alert')).toHaveTextContent(/semester/)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Fall 2026' } })
  fireEvent.click(button('Submit Review'))
  expect(screen.getByRole('alert')).toHaveTextContent(/rate this professor/)
  expect(writes).toHaveLength(0)
  fireEvent.click(button('4 out of 5 stars'))
  fireEvent.click(button('Engaging Lectures'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Clear examples.' } })
  fireEvent.click(button('Submit Review'))
  expect(await screen.findByText('Review submitted!')).toBeVisible()
  expect(writes).toEqual([{ path: 'reviews', body: {
    professor_id: 'p1', class_id: null, overall_rating: 4, workload_rating: null,
    semester: 'Fall 2026', comment: 'Clear examples.', tags: ['Engaging Lectures'],
  } }])
  expect(revalidatePath).toHaveBeenCalledWith('/professors/p1')
  expect(revalidatePath).not.toHaveBeenCalledWith('/classes/null')
})

it('keeps course ratings separate, includes both reviews on the profile and routes direct votes', async () => {
  rows.classes = [{ id: 'c1', title: 'Listed class', professor }]
  const fields = { helpful_count: 0, unhelpful_count: 0, semester: 'Fall 2026', tags: [] }
  rows.reviews = [
    { ...fields, id: 'r1', class_id: null, professor_id: 'p1', overall_rating: 3, workload_rating: null, created_at: '2026-12-02' },
    { ...fields, id: 'r2', class_id: 'c1', professor_id: null, overall_rating: 5, workload_rating: 2, created_at: '2026-12-01' },
  ]
  render(await ProfessorDetailPage({ params }))
  expect(requests.at(-1)?.searchParams.get('or')).toBe('(professor_id.eq.p1,class_id.in.(c1))')
  expect(screen.getByText('4.0 ★')).toBeVisible()
  expect(within(screen.getByRole('link')).getByText('5.0')).toBeVisible()
  expect(screen.getByText('Professor review')).toBeVisible()
  expect(screen.getAllByText('Listed class')).toHaveLength(2)
  expect(screen.getAllByText(/Workload/)).toHaveLength(1)
  fireEvent.click(screen.getAllByRole('button', { name: /👍 Helpful/ })[0])
  await waitFor(() => expect(revalidatePath).toHaveBeenCalledWith('/professors/p1'))
  expect(writes[0]).toMatchObject({ path: 'increment_helpful_count', body: { review_id: 'r1' } })
})

it('still requires and saves a workload for a listed class', async () => {
  render(<ReviewModal classId="c1" className="Listed class" professorName={professor.name} />)
  fireEvent.click(button(/Write a Review/))
  fireEvent.click(button('5 out of 5 stars'))
  fireEvent.click(button('Submit Review'))
  expect(screen.getByRole('alert')).toHaveTextContent(/workload/)
  expect(writes).toHaveLength(0)
  fireEvent.click(button('Light'))
  fireEvent.click(button('Submit Review'))
  expect(await screen.findByText('Review submitted!')).toBeVisible()
  expect(writes[0].body).toMatchObject({ class_id: 'c1', professor_id: null, overall_rating: 5, workload_rating: 2 })
  expect(revalidatePath).toHaveBeenCalledWith('/classes/c1')
})

it('counts direct reviews once in directory and home scores, without giving them to co-teachers', async () => {
  rows.professors = [professor, { id: 'p2' }, { id: 'p3' }]
  rows.reviews = [
    { professor_id: 'p1', overall_rating: 3, class: null },
    { professor_id: null, overall_rating: 5, class: {
      professor_id: 'p1', instructors: [{ professor_id: 'p1' }, { professor_id: 'p2' }],
    } },
  ]
  expect(await professorsWithStats()).toMatchObject([
    { id: 'p1', avg_overall: 4, review_count: 2 },
    { id: 'p2', avg_overall: 5, review_count: 1 },
    { id: 'p3', avg_overall: 0, review_count: 0 },
  ])
})
