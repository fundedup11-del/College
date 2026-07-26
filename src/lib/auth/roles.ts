/**
 * Role resolution.
 *
 * The authoritative role lives in `students.role`. Security decisions happen
 * server-side by reading that column. This module provides a typed helper and
 * a redirect-path mapping used by guards and login redirects.
 *
 * Requirements: 4.7
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "../types/db";

export const DEFAULT_ROLE: UserRole = "student";

/** Normalize an arbitrary value into a known UserRole, defaulting to "student". */
export function normalizeRole(value: unknown): UserRole {
  if (value === "admin" || value === "instructor" || value === "student") {
    return value;
  }
  return DEFAULT_ROLE;
}

/**
 * Resolve the authoritative role for a user id from the `students` table.
 * Returns the default role ("student") when the row or role is missing, and
 * never throws on a missing row (uses maybeSingle semantics).
 */
export async function resolveUserRole(
  supabase: SupabaseClient,
  userId: string
): Promise<UserRole> {
  if (!userId) return DEFAULT_ROLE;

  const { data, error } = await supabase
    .from("students")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_ROLE;
  }
  return normalizeRole((data as { role?: unknown }).role);
}

/**
 * Authorization capability helpers — the single source of truth for which
 * roles may access the admin and instructor areas.
 *
 * Admin is a superset of instructor: an admin can reach every instructor
 * route/feature in addition to all admin routes/features. These pure functions
 * are reused by middleware and the server-side layout guards so the rule is
 * defined in exactly one place.
 */

/** Admin areas require the admin role only. */
export function canAccessAdmin(role: UserRole): boolean {
  return role === "admin";
}

/** Instructor areas allow instructors AND admins (admin is a superset). */
export function canAccessInstructor(role: UserRole): boolean {
  return role === "instructor" || role === "admin";
}

/** Map a resolved role to its post-login landing route. */
export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/dashboard/admin";
    case "instructor":
      return "/instructor";
    default:
      return "/dashboard";
  }
}
