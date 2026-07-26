/**
 * Per-lesson video progress helpers.
 *
 * Requirements: 2.1, 2.2, 2.3, 2.5
 */
import type { SupabaseClient } from "@supabase/supabase-js";

/** A lesson counts as complete once this fraction of the video has been watched. */
export const COMPLETION_THRESHOLD = 0.9;

/**
 * Pure: does the watched position meet the completion threshold for the given duration?
 * Returns false for non-positive durations (unknown length can't be "complete").
 */
export function meetsCompletionThreshold(
  positionSeconds: number,
  durationSeconds: number
): boolean {
  if (!durationSeconds || durationSeconds <= 0) return false;
  return positionSeconds / durationSeconds >= COMPLETION_THRESHOLD;
}

export interface LessonPosition {
  positionSeconds: number;
  completed: boolean;
}

/** Read a student's saved position for a lesson (safe on zero/multiple rows). */
export async function getLessonProgress(
  supabase: SupabaseClient,
  studentId: string,
  lessonId: string
): Promise<LessonPosition> {
  const { data } = await supabase
    .from("lesson_progress")
    .select("position_seconds, completed")
    .eq("student_id", studentId)
    .eq("lesson_id", lessonId)
    .maybeSingle();
  return {
    positionSeconds: data?.position_seconds ?? 0,
    completed: !!data?.completed,
  };
}

/**
 * Persist the current playback position for a lesson, marking it complete when the
 * watched fraction crosses the threshold. Upserts on (student_id, lesson_id).
 */
export async function saveLessonProgress(
  supabase: SupabaseClient,
  args: {
    studentId: string;
    lessonId: string;
    courseId?: string | null;
    positionSeconds: number;
    durationSeconds: number;
  }
): Promise<boolean> {
  const completed = meetsCompletionThreshold(args.positionSeconds, args.durationSeconds);
  const { error } = await supabase.from("lesson_progress").upsert(
    {
      student_id: args.studentId,
      lesson_id: args.lessonId,
      course_id: args.courseId ?? null,
      position_seconds: Math.floor(args.positionSeconds),
      duration_seconds: Math.floor(args.durationSeconds) || null,
      completed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id, lesson_id" }
  );
  return !error && completed;
}
