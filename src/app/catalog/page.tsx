/**
 * Public course catalog (server component).
 *
 * Fetches published courses with the cookie-bound server client and hands them to a
 * client component for search/filter. Requirements: 1.1, 1.7
 */
import { createServerSupabase } from "@/lib/supabase/server";
import { listPublishedCourses } from "@/lib/catalog";
import { getAllRatingAggregates } from "@/lib/reviews";
import CatalogClient from "./CatalogClient";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const supabase = await createServerSupabase();
  const [courses, aggregates] = await Promise.all([
    listPublishedCourses(supabase),
    getAllRatingAggregates(supabase),
  ]);
  // Prefer real review aggregates over the stored rating when reviews exist.
  const merged = courses.map((c) => {
    const agg = aggregates[c.id];
    return agg && agg.count > 0 ? { ...c, rating: agg.average } : c;
  });
  return <CatalogClient courses={merged} />;
}
