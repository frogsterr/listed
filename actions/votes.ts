'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ReviewTarget } from '@/lib/types'
import { isValidVoterKey, reviewPath } from '@/lib/utils'

export async function upvoteReview(
  reviewId: string,
  voterKey: string,
  target: ReviewTarget
): Promise<{ error: string | null; alreadyVoted?: boolean }> {
  if (!isValidVoterKey(voterKey)) return { error: 'invalid voter key' }

  const supabase = await createClient()

  // Use the atomic RPC that handles dedup and increment together
  const { data, error } = await supabase.rpc('increment_helpful_count', {
    review_id: reviewId,
    voter_key: voterKey,
  })

  if (error) return { error: error.message }

  const result = data as { already_voted: boolean } | null
  const alreadyVoted = result?.already_voted ?? false

  if (!alreadyVoted) {
    revalidatePath(reviewPath(target))
  }

  return { error: null, alreadyVoted }
}

export async function downvoteReview(
  reviewId: string,
  voterKey: string,
  target: ReviewTarget
): Promise<{ error: string | null; alreadyVoted?: boolean }> {
  if (!isValidVoterKey(voterKey)) return { error: 'invalid voter key' }

  const supabase = await createClient()

  // Use the atomic RPC that handles dedup and increment together
  const { data, error } = await supabase.rpc('increment_unhelpful_count', {
    review_id: reviewId,
    voter_key: voterKey,
  })

  if (error) return { error: error.message }

  const result = data as { already_voted: boolean } | null
  const alreadyVoted = result?.already_voted ?? false

  if (!alreadyVoted) {
    revalidatePath(reviewPath(target))
  }

  return { error: null, alreadyVoted }
}
