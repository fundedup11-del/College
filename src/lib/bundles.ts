/**
 * Bundle helpers.
 *
 * A bundle groups several courses under one price. These pure helpers are shared
 * by the catalog UI and the enroll route, and are unit-testable in isolation.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface Bundle {
  id: string;
  name: string;
  price: string;
  description: string | null;
  courseIds: string[];
  active: boolean;
}

/** Normalize a raw bundles row (course_ids may be JSONB array or null). */
export function mapBundle(row: Record<string, unknown>): Bundle {
  const rawIds = row.course_ids;
  const courseIds = Array.isArray(rawIds)
    ? rawIds.filter((x): x is string => typeof x === "string")
    : [];
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    price: String(row.price ?? ""),
    description: (row.description as string | null) ?? null,
    courseIds,
    active: row.active !== false,
  };
}

/** True when a bundle's price represents "free" (R0, $0, blank, or "free"). */
export function isBundleFree(price: string | null | undefined): boolean {
  if (!price) return true;
  return /free|^r?\s*0([.,]0+)?$|^\$?\s*0([.,]0+)?$/i.test(price.trim());
}

/** Fetch all active bundles (public read). */
export async function fetchActiveBundles(supabase: SupabaseClient): Promise<Bundle[]> {
  const { data, error } = await supabase
    .from("bundles")
    .select("id, name, price, description, course_ids, active")
    .eq("active", true);
  if (error || !data) return [];
  return data.map((r) => mapBundle(r as Record<string, unknown>));
}
