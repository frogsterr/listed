import { describe, it, expect } from 'vitest'
import { validateReviewInput } from '@/lib/utils'

describe('validateReviewInput', () => {
  const valid = {
    class_id: 'abc-123',
    overall_rating: 4,
    workload_rating: 3,
    semester: 'Spring 2026',
    comment: 'Great class',
    tags: ['Engaging Lectures'],
  }

  it('accepts valid input', () => {
    expect(validateReviewInput(valid)).toBe(null)
  })

  it('rejects missing class_id', () => {
    expect(validateReviewInput({ ...valid, class_id: '' })).toMatch(/class/)
  })

  it('rejects overall_rating out of range', () => {
    expect(validateReviewInput({ ...valid, overall_rating: 6 })).toMatch(/rating/)
    expect(validateReviewInput({ ...valid, overall_rating: 0 })).toMatch(/rating/)
  })

  it('rejects workload_rating out of range', () => {
    expect(validateReviewInput({ ...valid, workload_rating: 0 })).toMatch(/workload/)
  })

  it('rejects missing semester', () => {
    expect(validateReviewInput({ ...valid, semester: '' })).toMatch(/semester/)
  })
})

describe('direct professor reviews', () => {
  const direct = { professor_id: 'p1', overall_rating: 4, semester: 'Fall 2026' }
  it('does not require a class or a workload', () => {
    expect(validateReviewInput(direct)).toBeNull()
    expect(validateReviewInput({ ...direct, workload_rating: 3 })).toMatch(/workload/i)
    expect(validateReviewInput({ ...direct, overall_rating: NaN })).toMatch(/rating/)
    expect(validateReviewInput({ ...direct, semester: '' })).toMatch(/semester/)
  })

  it('rejects ambiguous or missing targets and class reviews with no workload', () => {
    // @ts-expect-error A client can send two targets at runtime.
    expect(validateReviewInput({ ...direct, class_id: 'c1' })).toMatch(/class/)
    // @ts-expect-error A client can omit both targets at runtime.
    expect(validateReviewInput({ overall_rating: 5, semester: 'Fall 2026' })).toMatch(/class/)
    expect(validateReviewInput({ class_id: 'c1', overall_rating: 4, semester: 'Fall 2026' })).toMatch(/workload/)
  })
})
