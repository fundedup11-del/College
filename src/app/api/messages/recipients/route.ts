import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/env";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Allowed direct-message recipients for the caller.
 *
 * RLS prevents students from listing other users, so this route uses the
 * service-role client to return a SAFE, minimal directory (id, name, role only)
 * scoped by the caller's role:
 *   - student  → staff only (instructors + admins)
 *   - staff    → everyone (students + staff), minus self
 *
 * No emails or sensitive fields are returned.
 */
export async function GET(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "dm-recipients"), 30, 60_000);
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

    const userClient = createClient(getSupabaseUrl(), getSupabaseAnonKey());
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: me } = await supabaseAdmin
      .from("students")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const isStaff = me?.role === "admin" || me?.role === "instructor";

    let query = supabaseAdmin
      .from("students")
      .select("id, full_name, email, role")
      .neq("id", user.id)
      .order("full_name", { ascending: true });

    // Students may only message staff.
    if (!isStaff) {
      query = query.in("role", ["admin", "instructor"]);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const recipients = (data || []).map((r: { id: string; full_name: string | null; email: string | null; role: string }) => ({
      id: r.id,
      name: r.full_name || r.email?.split("@")[0] || "User",
      role: r.role,
    }));

    return NextResponse.json({ recipients });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
