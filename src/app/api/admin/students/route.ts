import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/env";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Admin Students API Route
 *
 * Uses the Supabase service-role client (RLS bypassed) to return all students.
 * The caller is verified from their bearer token and the authoritative role is
 * read from students.role (not user_metadata). Only admins are permitted.
 *
 * Requirements: 9.1, 2.5, 9.6
 */
export async function GET(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "admin-students"), 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the requesting user from their access token (anon client, just to resolve identity).
    const userClient = createClient(getSupabaseUrl(), getSupabaseAnonKey());
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Authoritative role check against students.role via the service-role client.
    const { data: profile } = await supabaseAdmin
      .from("students")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: admin role required" }, { status: 403 });
    }

    // Fetch all students (service role bypasses RLS).
    const { data: students, error: studentsError } = await supabaseAdmin
      .from("students")
      .select("id, email, full_name, first_name, last_name, enrolled_at, status, location, avatar_url, role, plan")
      .order("enrolled_at", { ascending: false });

    if (studentsError) {
      console.error("students table error:", studentsError.message);
      return NextResponse.json({ students: [], error: studentsError.message }, { status: 500 });
    }

    // Fetch progress to enrich each student.
    const { data: progressData } = await supabaseAdmin
      .from("user_progress")
      .select("student_id, course_id, overall_percentage, last_accessed");

    const progressMap: Record<string, { progress: number; lastAccessed: string }> = {};
    progressData?.forEach((p: { student_id: string; overall_percentage: number | null; last_accessed: string | null }) => {
      if (!progressMap[p.student_id]) {
        progressMap[p.student_id] = {
          progress: p.overall_percentage || 0,
          lastAccessed: p.last_accessed || "",
        };
      }
    });

    const enriched = (students || []).map((s: Record<string, unknown>) => {
      const prog = progressMap[s.id as string];
      return {
        ...s,
        progress: prog?.progress || 0,
        lastAccessed: prog?.lastAccessed || null,
      };
    });

    return NextResponse.json({ students: enriched, total: enriched.length });
  } catch (error) {
    console.error("Admin students API error:", error);
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
