/**
 * Afterschool — multi-tenant mini-LMS types & helpers.
 */
export interface Afterschool {
  id: string;
  owner_id: string;
  name: string;
  slug: string | null;
  tagline: string | null;
  about: string | null;
  category: string | null;
  banner_url: string | null;
  logo_url: string | null;
  theme_color: string | null;
  status: "pending" | "approved" | "suspended" | "rejected";
  created_at: string;
}

export interface AfterschoolMember {
  id: string;
  afterschool_id: string;
  student_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  student_name?: string | null;
  student_email?: string | null;
}

export interface AfterschoolPost {
  id: string;
  afterschool_id: string;
  type: "class" | "announcement" | "material";
  title: string;
  content: string | null;
  video_url: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
}

export interface AfterschoolComment {
  id: string;
  post_id: string;
  afterschool_id: string;
  user_id: string;
  user_name: string | null;
  content: string;
  created_at: string;
}

export interface AfterschoolEvent {
  id: string;
  afterschool_id: string;
  title: string;
  description: string | null;
  starts_at: string | null;
  meeting_url: string | null;
  created_at: string;
}

export interface AfterschoolAssignment {
  id: string;
  afterschool_id: string;
  title: string;
  instructions: string | null;
  due_date: string | null;
  points: number | null;
  type: "assignment" | "quiz";
  quiz_data_json: { q: string; options: string[]; answerIdx: number }[] | null;
  created_at: string;
}

export interface AfterschoolSubmission {
  id: string;
  assignment_id: string;
  afterschool_id: string;
  student_id: string;
  student_name: string | null;
  content: string | null;
  file_url: string | null;
  score: number | null;
  feedback: string | null;
  graded: boolean;
  quiz_answers_json: Record<string, number> | null;
  created_at: string;
  updated_at: string;
}

export const AFTERSCHOOL_CATEGORIES = [
  "Academic Tutoring",
  "Coding & Tech",
  "Languages",
  "Business & Finance",
  "Creative Arts",
  "Music",
  "Test Prep",
  "Health & Wellness",
  "Trades & Skills",
  "Other",
];

export interface AfterschoolAttendance {
  id: string;
  afterschool_id: string;
  event_id: string | null;
  student_id: string;
  status: "present" | "absent" | "late" | "excused";
  notes: string | null;
  marked_at: string;
}

export interface AfterschoolTimetable {
  id: string;
  afterschool_id: string;
  day_of_week: number; // 0=Sun … 6=Sat
  start_time: string;
  end_time: string;
  subject: string;
  room: string | null;
  color: string | null;
  created_at: string;
}

/** Make a URL-safe slug from a name (plus a short random suffix for uniqueness). */
export function slugify(name: string): string {
  const base = (name || "school")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "school"}-${suffix}`;
}
export interface AfterschoolMessage {
  id: string;
  afterschool_id: string;
  sender_id: string;
  sender_name: string | null;
  receiver_id: string | null;
  content: string;
  created_at: string;
}
