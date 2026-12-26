'use server'

import { isAdmin } from '@/lib/admin'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { reviewPath, validateReviewInput } from '@/lib/utils'
import type { ReviewInput } from '@/lib/utils'

export async function submitReview(input: ReviewInput): Promise<{ error: string | null }> {
  const error = validateReviewInput(input)
  if (error) return { error }

  const supabase = await createClient()
  const { error: dbError } = await supabase.from('reviews').insert({
    class_id: input.class_id ?? null,
    professor_id: input.professor_id ?? null,
    overall_rating: input.overall_rating,
    workload_rating: input.workload_rating ?? null,
    semester: input.semester,
    comment: input.comment ?? null,
    tags: input.tags ?? [],
  })

  if (dbError) return { error: dbError.message }

  revalidatePath(reviewPath(input))
  revalidatePath('/professors')
  revalidatePath('/classes')
  revalidatePath('/schedule')
  revalidatePath('/')
  return { error: null }
}

export async function deleteReview(reviewId: string): Promise<{ error: string | null }> {
  if (!(await isAdmin())) return { error: 'Admin access required.' }
  const { createServiceClient } = await import('@/lib/supabase/service')
  const supabase = createServiceClient()
  const { error } = await supabase.from('reviews').delete().eq('id', reviewId)
  if (error) return { error: error.message }
  revalidatePath('/', 'layout')
  return { error: null }
}
