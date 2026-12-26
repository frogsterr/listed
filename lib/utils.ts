import type { ReviewTarget } from '@/lib/types'

export function formatTime(time: string): string {
  if (!time || !time.includes(':')) return ''
  const [hourStr, minuteStr] = time.split(':')
  let hour = parseInt(hourStr, 10)
  if (isNaN(hour)) return ''
  const minute = minuteStr ?? '00'
  const period = hour >= 12 ? 'pm' : 'am'
  if (hour > 12) hour -= 12
  if (hour === 0) hour = 12
  return `${hour}:${minute}${period}`
}

export function workloadToLabel(rating: number): string {
  const labels: Record<number, string> = {
    1: 'Very Light',
    2: 'Light',
    3: 'Medium',
    4: 'Heavy',
    5: 'Very Heavy',
  }
  return labels[rating] ?? 'Unknown'
}

export function starsArray(rating: number): ('full' | 'empty')[] {
  return Array.from({ length: 5 }, (_, i) => (i < rating ? 'full' : 'empty'))
}

export function roundToHalf(num: number): number {
  return Math.round(num * 2) / 2
}

export function generateVoterKey(): string {
  return `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function isValidVoterKey(key: string): boolean {
  return typeof key === 'string' && key.length > 0 && key.length <= 128
}

export function reviewPath(target: ReviewTarget): string {
  return target.professor_id != null
    ? `/professors/${target.professor_id}`
    : `/classes/${target.class_id}`
}

export type ReviewInput = ReviewTarget & {
  overall_rating: number
  workload_rating?: number | null
  semester: string
  comment?: string
  tags?: string[]
}

export function validateReviewInput(input: ReviewInput): string | null {
  const { class_id, professor_id, overall_rating, workload_rating } = input
  const target = class_id ?? professor_id
  if ((class_id != null && professor_id != null) || typeof target !== 'string' || !target.trim()) {
    return 'Choose exactly one class or professor.'
  }
  if (!Number.isInteger(overall_rating) || overall_rating < 1 || overall_rating > 5) return 'rating must be 1–5'
  if (class_id != null) {
    if (workload_rating == null || !Number.isInteger(workload_rating) || workload_rating < 1 || workload_rating > 5) return 'workload must be 1–5'
  } else if (workload_rating != null) {
    return 'Workload only applies to class reviews.'
  }
  if (!/^(Fall|Spring) \d{4}$/.test(input.semester)) return 'A valid semester is required.'
  return null
}
