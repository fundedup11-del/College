/**
 * Catalog & discovery query helpers.
 *
 * Functions accept a Supabase client so they work in both server components (cookie
 * client) and client components (browser client). RLS allows public reads of courses
 * and curriculum tables.
 *
 * Requirements: 1.1, 1.4, 1.6
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CourseRow,
  CourseLevelRow,
  CourseModuleRow,
  LessonRow,
} from "@/lib/types/db";

export interface CatalogCourse {
  id: string;
  code: string;
  title: string;
  subtitle: string | null;
  instructor: string | null;
  price: string | null;
  duration: string | null;
  coverImage: string | null;
  category: string | null;
  rating: number | null;
  enrolled: number | null;
  coinCost: number;
}

function toCatalogCourse(c: CourseRow): CatalogCourse {
  return {
    id: c.id,
    code: c.code,
    title: c.title,
    subtitle: c.subtitle,
    instructor: c.instructor,
    price: c.price,
    duration: c.duration,
    coverImage: c.cover_image,
    category: c.category,
    rating: c.rating,
    enrolled: c.enrolled,
    coinCost: Number((c as { coin_cost?: number }).coin_cost) || 0,
  };
}

/** List published courses for the public catalog. Treats NULL `published` as true. */
export async function listPublishedCourses(
  supabase: SupabaseClient
): Promise<CatalogCourse[]> {
  const { data, error } = await supabase
    .from("courses")
    .select("*")
    .or("published.eq.true,published.is.null")
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as CourseRow[]).map(toCatalogCourse);
}

export interface LandingLesson {
  id: string;
  title: string;
  isPreview: boolean;
}
export interface LandingModule {
  id: string;
  title: string;
  lessons: LandingLesson[];
}
export interface LandingLevel {
  id: string;
  name: string;
  description: string | null;
  modules: LandingModule[];
}
export interface CourseLanding {
  course: CourseRow;
  outcomes: string[];
  levels: LandingLevel[];
}

/** Fetch a course plus its ordered syllabus for the landing page. */
export async function getCourseLanding(
  supabase: SupabaseClient,
  courseId: string
): Promise<CourseLanding | null> {
  const { data: course } = await supabase
    .from("courses")
    .select("*")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return null;

  const [{ data: levels }, { data: modules }, { data: lessons }] = await Promise.all([
    supabase.from("course_levels").select("*").eq("course_id", courseId).order("level_order", { ascending: true }),
    supabase.from("course_modules").select("*").order("module_order", { ascending: true }),
    supabase.from("lessons").select("*").order("lesson_order", { ascending: true }),
  ]);

  const levelRows = (levels as CourseLevelRow[]) || [];
  const moduleRows = (modules as CourseModuleRow[]) || [];
  const lessonRows = (lessons as LessonRow[]) || [];

  const builtLevels: LandingLevel[] = levelRows.map((l) => ({
    id: l.id,
    name: l.name,
    description: l.description,
    modules: moduleRows
      .filter((m) => m.level_id === l.id)
      .map((m) => ({
        id: m.id,
        title: m.title,
        lessons: lessonRows
          .filter((ls) => ls.module_id === m.id)
          .map((ls) => ({ id: ls.id, title: ls.title, isPreview: !!ls.is_preview })),
      })),
  }));

  const outcomesRaw = (course as CourseRow).outcomes;
  const outcomes = Array.isArray(outcomesRaw) ? (outcomesRaw as string[]) : [];

  return { course: course as CourseRow, outcomes, levels: builtLevels };
}

/**
 * True when a price string represents a free course (blank, "free", or zero).
 * Used to let students enrol in free courses directly, skipping checkout.
 */
export function isFreePrice(price: string | null | undefined): boolean {
  if (!price) return true;
  return /free|^r?\s*0([.,]0+)?$|^\$?\s*0([.,]0+)?$/i.test(price.trim());
}

/** Enroll a student in a course (idempotent active enrollment). */
export async function enrollInCourse(
  supabase: SupabaseClient,
  studentId: string,
  courseId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("enrollments")
    .upsert(
      { student_id: studentId, course_id: courseId, status: "active" },
      { onConflict: "student_id, course_id" }
    );
  return error ? { ok: false, error: error.message } : { ok: true };
}
