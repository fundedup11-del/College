/**
 * Public bundles catalog (server component).
 *
 * Lists active bundles and the courses each contains, then hands them to a client
 * component that performs the enroll/purchase action.
 */
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActiveBundles } from "@/lib/bundles";
import { listPublishedCourses } from "@/lib/catalog";
import BundlesClient from "./BundlesClient";

export const dynamic = "force-dynamic";

export default async function BundlesPage() {
  const supabase = await createServerSupabase();
  const [bundles, courses] = await Promise.all([
    fetchActiveBundles(supabase),
    listPublishedCourses(supabase),
  ]);
  const courseTitleById: Record<string, string> = {};
  courses.forEach((c) => {
    courseTitleById[c.id] = c.title;
  });
  return <BundlesClient bundles={bundles} courseTitleById={courseTitleById} />;
}
