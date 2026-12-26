import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ReviewModal from '@/components/ReviewModal'
import ReviewList from '@/components/ReviewList'
import ClassCard from '@/components/ClassCard'
import type { ClassWithStats, Review } from '@/lib/types'

export default async function ProfessorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: professor } = await supabase
    .from('professors')
    .select('*')
    .eq('id', id)
    .single()

  if (!professor) notFound()

  const { data: assignments, error: assignmentError } = await supabase.from('class_professors').select('class_id').eq('professor_id', id)
  if (assignmentError) throw new Error('Unable to load teaching assignments')
  const { data: classes, error: classError } = await supabase
    .from('classes')
    .select('*, professor:professors!classes_professor_id_fkey(id, name, created_at)')
    .or(`professor_id.eq.${professor.id}${assignments?.length ? `,id.in.(${assignments.map(a => a.class_id).join(',')})` : ''}`)

  if (classError) throw new Error('Unable to load classes')

  const classIds = (classes ?? []).map(cls => cls.id)
  const { data: reviews, error: reviewError } = await supabase
    .from('reviews')
    .select('*')
    .or(`professor_id.eq.${professor.id}${classIds.length ? `,class_id.in.(${classIds.join(',')})` : ''}`)
    .order('created_at', { ascending: false })

  if (reviewError) throw new Error('Unable to load reviews')
  const allReviews: Review[] = reviews ?? []

  const statsMap = new Map<string, { sum: number; count: number }>()
  for (const r of allReviews) {
    if (r.class_id === null) continue
    const existing = statsMap.get(r.class_id) ?? { sum: 0, count: 0 }
    statsMap.set(r.class_id, { sum: existing.sum + r.overall_rating, count: existing.count + 1 })
  }

  const classesWithStats: ClassWithStats[] = (classes ?? []).map(cls => {
    const stats = statsMap.get(cls.id) ?? { sum: 0, count: 0 }
    return {
      ...cls,
      avg_overall: stats.count > 0 ? stats.sum / stats.count : 0,
      review_count: stats.count,
    }
  })

  const avgOverall = allReviews.length
    ? allReviews.reduce((s, r) => s + r.overall_rating, 0) / allReviews.length
    : 0

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
      <div className="bg-white border border-cream-border rounded-xl p-5">
        <h1 className="text-2xl font-bold text-gray-900">{professor.name}</h1>
        {allReviews.length > 0 && (
          <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
            <span className="text-primary font-bold text-lg">{avgOverall.toFixed(1)} ★</span>
            <span>{allReviews.length} review{allReviews.length === 1 ? '' : 's'}</span>
          </div>
        )}
        <ReviewModal professorId={professor.id} professorName={professor.name} />
      </div>

      {classesWithStats.length > 0 && (
        <div>
          <h2 className="text-xs font-bold text-primary uppercase tracking-widest mb-3">Classes</h2>
          <div className="flex flex-col gap-2">
            {classesWithStats.map(cls => <ClassCard key={cls.id} cls={cls} />)}
          </div>
        </div>
      )}

      {allReviews.length > 0 && (
        <ReviewList
          reviews={allReviews}
          classLabels={Object.fromEntries(classesWithStats.map(cls => [cls.id, cls.title]))}
        />
      )}

      {allReviews.length === 0 && (
        <div className="text-center py-8 text-gray-400 text-sm">No reviews yet.</div>
      )}
    </div>
  )
}
