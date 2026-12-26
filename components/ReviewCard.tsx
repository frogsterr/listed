'use client'

import { useState, useSyncExternalStore } from 'react'
import { upvoteReview, downvoteReview } from '@/actions/votes'
import { generateVoterKey } from '@/lib/utils'
import TagBadge from '@/components/TagBadge'
import StarDisplay from '@/components/StarDisplay'
import { workloadToLabel } from '@/lib/utils'
import type { Review, ReviewTarget } from '@/lib/types'

function subscribeToStorage(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

const VOTER_KEY_STORAGE = 'listed_voter_key'

function getOrCreateVoterKey(): string {
  if (typeof window === 'undefined') return ''
  let key = localStorage.getItem(VOTER_KEY_STORAGE)
  if (!key) {
    key = generateVoterKey()
    localStorage.setItem(VOTER_KEY_STORAGE, key)
  }
  return key
}

interface Props {
  review: Review
  highlighted?: boolean
  label?: string
}

export default function ReviewCard({ review, highlighted = false, label }: Props) {
  const target: ReviewTarget = review.class_id === null
    ? { professor_id: review.professor_id }
    : { class_id: review.class_id }
  const [helpfulCount, setHelpfulCount] = useState(review.helpful_count)
  const [unhelpfulCount, setUnhelpfulCount] = useState(review.unhelpful_count ?? 0)
  const [voted, setVoted] = useState(false)
  const [downvoted, setDownvoted] = useState(false)
  const [upvoteLoading, setUpvoteLoading] = useState(false)
  const [downvoteLoading, setDownvoteLoading] = useState(false)

  const storedVotes = useSyncExternalStore(subscribeToStorage, () => {
    try { return `${localStorage.getItem(`voted_${review.id}`) ? '1' : '0'}${localStorage.getItem(`downvoted_${review.id}`) ? '1' : '0'}` }
    catch { return '00' }
  }, () => '00')
  const hasUpvoted = voted || storedVotes[0] === '1'
  const hasDownvoted = downvoted || storedVotes[1] === '1'

  async function handleUpvote() {
    if (hasUpvoted || upvoteLoading) return
    setUpvoteLoading(true)
    const voterKey = getOrCreateVoterKey()
    const { error, alreadyVoted } = await upvoteReview(review.id, voterKey, target)
    if (error) { console.error('upvote failed:', error); setUpvoteLoading(false); return }
    if (!alreadyVoted) {
      setHelpfulCount(c => c + 1)
      localStorage.setItem(`voted_${review.id}`, '1')
      setVoted(true)
    } else {
      setVoted(true)
    }
    setUpvoteLoading(false)
  }

  async function handleDownvote() {
    if (hasDownvoted || downvoteLoading) return
    setDownvoteLoading(true)
    const voterKey = getOrCreateVoterKey()
    const { error, alreadyVoted } = await downvoteReview(review.id, voterKey, target)
    if (error) { console.error('downvote failed:', error); setDownvoteLoading(false); return }
    if (!alreadyVoted) {
      setUnhelpfulCount(c => c + 1)
      localStorage.setItem(`downvoted_${review.id}`, '1')
      setDownvoted(true)
    } else {
      setDownvoted(true)
    }
    setDownvoteLoading(false)
  }

  return (
    <div
      className={`bg-white rounded-xl p-4 flex flex-col gap-3 ${
        highlighted ? 'border-2 border-primary' : 'border border-cream-border'
      }`}
    >
      <div className="flex justify-between items-center">
        <StarDisplay rating={review.overall_rating} size="md" />
        <span className="text-xs text-gray-400">{review.semester}</span>
      </div>

      {label && <div className="text-xs font-semibold text-gray-600">{label}</div>}

      {review.comment && (
        <p className="text-sm text-gray-700 leading-relaxed">{review.comment}</p>
      )}

      {(review.workload_rating != null || review.tags?.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {review.workload_rating != null && <TagBadge tag={`Workload: ${workloadToLabel(review.workload_rating)}`} />}
          {review.tags?.map(tag => <TagBadge key={tag} tag={tag} />)}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleUpvote}
          disabled={hasUpvoted || upvoteLoading}
          className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
            hasUpvoted
              ? 'bg-cream-hover border-primary text-primary font-semibold'
              : 'bg-cream border-cream-border text-gray-500 hover:border-primary hover:text-primary'
          }`}
        >
          👍 Helpful ({helpfulCount})
        </button>
        <button
          onClick={handleDownvote}
          disabled={hasDownvoted || downvoteLoading}
          className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
            hasDownvoted
              ? 'bg-red-50 border-red-400 text-red-500 font-semibold'
              : 'bg-cream border-cream-border text-gray-500 hover:border-red-300 hover:text-red-400'
          }`}
        >
          👎 Not Helpful ({unhelpfulCount})
        </button>
      </div>
    </div>
  )
}
