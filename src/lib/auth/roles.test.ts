import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeRole,
  dashboardPathForRole,
  resolveUserRole,
  canAccessAdmin,
  canAccessInstructor,
  DEFAULT_ROLE,
} from "./roles";

/** Build a minimal fake Supabase client whose students.role query returns `row`. */
function fakeSupabase(row: { role?: unknown } | null, error: unknown = null): SupabaseClient {
  const builder = {
    select() { return builder; },
    eq() { return builder; },
    maybeSingle() { return Promise.resolve({ data: row, error }); },
  };
  return { from: () => builder } as unknown as SupabaseClient;
}

describe("normalizeRole", () => {
  it("passes through known roles", () => {
    expect(normalizeRole("admin")).toBe("admin");
    expect(normalizeRole("instructor")).toBe("instructor");
    expect(normalizeRole("student")).toBe("student");
  });

  it("falls back to the default role for unknown/empty values", () => {
    expect(normalizeRole(undefined)).toBe(DEFAULT_ROLE);
    expect(normalizeRole(null)).toBe(DEFAULT_ROLE);
    expect(normalizeRole("superuser")).toBe(DEFAULT_ROLE);
    expect(normalizeRole(42)).toBe(DEFAULT_ROLE);
  });
});

describe("dashboardPathForRole", () => {
  it("maps each role to its landing route", () => {
    expect(dashboardPathForRole("admin")).toBe("/dashboard/admin");
    expect(dashboardPathForRole("instructor")).toBe("/instructor");
    expect(dashboardPathForRole("student")).toBe("/dashboard");
  });
});

describe("canAccessAdmin", () => {
  it("grants only the admin role", () => {
    expect(canAccessAdmin("admin")).toBe(true);
    expect(canAccessAdmin("instructor")).toBe(false);
    expect(canAccessAdmin("student")).toBe(false);
  });
});

describe("canAccessInstructor", () => {
  it("grants instructors and admins (admin is a superset)", () => {
    expect(canAccessInstructor("instructor")).toBe(true);
    expect(canAccessInstructor("admin")).toBe(true);
  });

  it("denies students", () => {
    expect(canAccessInstructor("student")).toBe(false);
  });
});

describe("combined-access invariants", () => {
  const roles = ["admin", "instructor", "student"] as const;

  it("admin access implies instructor access (Property 1)", () => {
    for (const r of roles) {
      if (canAccessAdmin(r)) {
        expect(canAccessInstructor(r)).toBe(true);
      }
    }
  });

  it("students are denied both areas (Property 2)", () => {
    expect(canAccessAdmin("student")).toBe(false);
    expect(canAccessInstructor("student")).toBe(false);
  });

  it("admin access is exclusive to the admin role (Property 3)", () => {
    for (const r of roles) {
      expect(canAccessAdmin(r)).toBe(r === "admin");
    }
  });
});

describe("resolveUserRole", () => {
  it("resolves the role from the students row", async () => {
    expect(await resolveUserRole(fakeSupabase({ role: "admin" }), "u1")).toBe("admin");
    expect(await resolveUserRole(fakeSupabase({ role: "instructor" }), "u1")).toBe("instructor");
    expect(await resolveUserRole(fakeSupabase({ role: "student" }), "u1")).toBe("student");
  });

  it("returns the default role when the row is missing", async () => {
    expect(await resolveUserRole(fakeSupabase(null), "u1")).toBe(DEFAULT_ROLE);
  });

  it("returns the default role on a query error", async () => {
    expect(await resolveUserRole(fakeSupabase(null, { message: "boom" }), "u1")).toBe(DEFAULT_ROLE);
  });

  it("returns the default role when no userId is supplied", async () => {
    expect(await resolveUserRole(fakeSupabase({ role: "admin" }), "")).toBe(DEFAULT_ROLE);
  });
});
