/**
 * Course reviews & ratings helpers.
 *
 * Requirements: 4.1, 4.2, 4.4, 4.5, 4.6
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface RatingAggregate {
  average: number; // rounded to 1 decimal
  count: number;
}

/** Pure: average (1 decimal) and count from a list of 1–5 ratings. */
export function aggregateRating(ratings: number[]): RatingAggregate {
  const count = ratings.length;
  if (count === 0) return { average: 0, count: 0 };
  const sum = ratings.reduce((a, r) => a + r, 0);
  return { average: Math.round((sum / count) * 10) / 10, count };
}

export interface CourseReview {
  id: string;
  studentId: string;
  authorName: string;
  rating: number;
  text: string | null;
  createdAt: string | null;
}

interface ReviewJoinRow {
  id: string;
  student_id: string;
  rating: number;
  review_text: string | null;
  created_at: string | null;
  students?: { full_name: string | null } | null;
}

/** List a course's reviews (most recent first) plus the rating aggregate. */
export async function listCourseReviews(
  supabase: SupabaseClient,
  courseId: string
): Promise<{ reviews: CourseReview[]; aggregate: RatingAggregate }> {
  const { data, error } = await supabase
    .from("course_reviews")
    .select("id, student_id, rating, review_text, created_at, students(full_name)")
    .eq("course_id", courseId)
    .order("created_at", { ascending: false });

  if (error || !data) return { reviews: [], aggregate: { average: 0, count: 0 } };

  const rows = data as unknown as ReviewJoinRow[];
  const reviews: CourseReview[] = rows.map((r) => ({
    id: r.id,
    studentId: r.student_id,
    authorName: r.students?.full_name || "Student",
    rating: r.rating,
    text: r.review_text,
    createdAt: r.created_at,
  }));
  return { reviews, aggregate: aggregateRating(reviews.map((r) => r.rating)) };
}

/** Upsert the signed-in student's review. Requires an active enrollment (Req 4.4). */
export async function upsertReview(
  supabase: SupabaseClient,
  studentId: string,
  courseId: string,
  rating: number,
  reviewText: string
): Promise<{ ok: boolean; error?: string }> {
  if (rating < 1 || rating > 5) return { ok: false, error: "Rating must be 1–5." };

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id")
    .eq("student_id", studentId)
    .eq("course_id", courseId)
    .eq("status", "active")
    .maybeSingle();
  if (!enrollment) {
    return { ok: false, error: "You must be enrolled to review this course." };
  }

  const { error } = await supabase.from("course_reviews").upsert(
    {
      student_id: studentId,
      course_id: courseId,
      rating,
      review_text: reviewText || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id, course_id" }
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Delete the signed-in student's review for a course. */
export async function deleteReview(
  supabase: SupabaseClient,
  studentId: string,
  courseId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("course_reviews")
    .delete()
    .eq("student_id", studentId)
    .eq("course_id", courseId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Fetch rating aggregates for all courses, keyed by course_id. */
export async function getAllRatingAggregates(
  supabase: SupabaseClient
): Promise<Record<string, RatingAggregate>> {
  const { data } = await supabase.from("course_reviews").select("course_id, rating");
  const byCourse: Record<string, number[]> = {};
  ((data as { course_id: string; rating: number }[]) || []).forEach((r) => {
    (byCourse[r.course_id] ||= []).push(r.rating);
  });
  const result: Record<string, RatingAggregate> = {};
  for (const [courseId, ratings] of Object.entries(byCourse)) {
    result[courseId] = aggregateRating(ratings);
  }
  return result;
}
