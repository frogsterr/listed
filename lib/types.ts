export interface Professor {
  id: string
  name: string
  created_at: string
}

export interface Class {
  id: string
  title: string
  category: string | null
  professor_id: string | null
  requirements?: string[]
  course_codes?: string[]
  credits?: number | null
  catalog_instructors?: string[]
  instructors?: { professor: Professor | null }[]
  meeting_days: string[]
  start_time: string | null  // e.g. "10:00"
  end_time: string | null    // e.g. "11:30"
  semester: string
  created_at: string
  // Joined
  professor?: Professor
}

export type ReviewTarget =
  | { class_id: string; professor_id?: null }
  | { class_id?: null; professor_id: string }

interface ReviewFields {
  id: string
  overall_rating: number
  comment: string | null
  tags: string[]
  semester: string
  helpful_count: number
  unhelpful_count: number
  created_at: string
}

export type ClassReview = ReviewFields & { class_id: string; professor_id: null; workload_rating: number }
export type ProfessorReview = ReviewFields & { class_id: null; professor_id: string; workload_rating: null }
export type Review = ClassReview | ProfessorReview

export interface ReviewVote {
  id: string
  review_id: string
  voter_key: string
  created_at: string
}

export interface ReviewDownvote {
  id: string
  review_id: string
  voter_key: string
  created_at: string
}

// Aggregated views
export interface ClassWithStats extends Class {
  avg_overall: number
  review_count: number
}

export interface ProfessorWithStats extends Professor {
  avg_overall: number
  review_count: number
}
