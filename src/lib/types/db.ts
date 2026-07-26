/**
 * Database row shapes returned by Supabase (snake_case, *_json, *_order).
 *
 * These mirror the tables defined in schema.sql and are intentionally kept
 * separate from the camelCase domain model in `src/context/initialCourses.ts`.
 * Mapping functions in CourseContext translate these rows into domain types.
 *
 * Requirements: 1.2
 */

/** Authoritative user role source. */
export type UserRole = "student" | "instructor" | "admin";

/** Canonical profile table. */
export interface StudentRow {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  plan: string | null;
  role: UserRole;
  status: string | null;
  location: string | null;
  avatar_url: string | null;
  enrolled_at: string | null;
}

export interface CourseRow {
  id: string;
  code: string;
  title: string;
  subtitle: string | null;
  price: string | null;
  duration: string | null;
  icon: string | null;
  color: string | null;
  cover_image: string | null;
  pdf_syllabus: string | null;
  enrolled: number | null;
  rating: number | null;
  instructor: string | null;
  levels_data: unknown | null;
  created_at: string;
  published: boolean | null;
  category: string | null;
  outcomes: unknown | null;
}

export interface CourseLevelRow {
  id: string;
  course_id: string;
  name: string;
  description: string | null;
  level_order: number | null;
  locked_by_default: boolean | null;
  unlock_exam_id: string | null;
}

export interface CourseModuleRow {
  id: string;
  level_id: string;
  title: string;
  module_order: number | null;
}

export interface LessonRow {
  id: string;
  module_id: string;
  title: string;
  mins: number | null;
  lesson_order: number | null;
  video_url: string | null;
  pdf_url: string | null;
  image_url: string | null;
  content: string | null;
  is_preview: boolean | null;
  transcript: string | null;
}

export interface QuizRow {
  id: string;
  module_id: string;
  title: string;
  mins: number | null;
  passing_score: number | null;
}

export interface QuizQuestionRow {
  id: string;
  quiz_id: string;
  type: string | null;
  question: string;
  options_json: unknown | null;
  correct_answer_idx: number | null;
  question_order: number | null;
}

export interface AssignmentRow {
  id: string;
  level_id: string;
  title: string;
  type: string | null;
  due: string | null;
  time_est: string | null;
  instructions: string | null;
  rubric_json: unknown | null;
  peer_reviewed: boolean | null;
  peer_reviews_required: number | null;
}

export interface ExamRow {
  id: string;
  level_id: string;
  title: string;
  duration_mins: number | null;
  questions_count: number | null;
  passing_score: number | null;
  date_str: string | null;
  attempts_allowed: number | null;
}

export interface ExamQuestionRow {
  id: string;
  exam_id: string;
  type: string | null;
  question: string;
  options_json: unknown | null;
  correct_answer_idx: number | null;
  question_order: number | null;
}

export interface CourseCertificationRow {
  id: string;
  level_id: string;
  title: string;
  requirement: string | null;
  icon: string | null;
  color: string | null;
}

export interface EnrollmentRow {
  id: string;
  student_id: string;
  course_id: string;
  status: "active" | "inactive";
  enrolled_at: string | null;
}

export interface UserProgressRow {
  id: string;
  student_id: string;
  course_id: string;
  completed_lessons: string[] | null;
  passed_exams: string[] | null;
  overall_percentage: number | null;
  last_accessed: string | null;
}

export interface QuizResultRow {
  id: string;
  student_id: string;
  course_id: string | null;
  quiz_id: string | null;
  score: number | null;
  passed: boolean | null;
  answers: unknown | null;
  attempted_at: string | null;
}

export interface ExamResultRow {
  id: string;
  student_id: string;
  course_id: string | null;
  exam_id: string | null;
  score: number | null;
  passed: boolean | null;
  created_at: string | null;
}

export interface SubmissionRow {
  id: string;
  user_id: string;
  student: string | null;
  student_name: string | null;
  email: string | null;
  assignment: string | null;
  assignment_id: string | null;
  course: string | null;
  course_id: string | null;
  level_id: string | null;
  content: string | null;
  file_url: string | null;
  graded: boolean | null;
  score: number | null;
  grade: string | null;
  feedback: string | null;
  created_at: string | null;
}

export interface CertificateRow {
  id: string;
  student_id: string;
  course_id: string;
  level_id: string;
  cert_title: string | null;
  student_name: string | null;
  course_title: string | null;
  level_name: string | null;
  verification_hash: string;
  issued_date: string | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string | null;
  message: string | null;
  type: string | null;
  link: string | null;
  read: boolean | null;
  created_at: string | null;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string | null;
  content: string;
  created_at: string | null;
}

export interface PaymentRow {
  id: string;
  user_id: string | null;
  amount: number | null;
  plan: string | null;
  status: "pending" | "completed" | "failed" | "cancelled";
  provider: string | null;
  reference: string | null;
  metadata: unknown | null;
  created_at: string | null;
}

export interface LessonProgressRow {
  id: string;
  student_id: string;
  lesson_id: string;
  course_id: string | null;
  position_seconds: number | null;
  duration_seconds: number | null;
  completed: boolean | null;
  updated_at: string | null;
}

export interface CourseReviewRow {
  id: string;
  student_id: string;
  course_id: string;
  rating: number;
  review_text: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface PeerReviewRow {
  id: string;
  submission_id: string;
  reviewer_id: string;
  scores_json: unknown | null;
  score: number | null;
  comments: string | null;
  created_at: string | null;
}
