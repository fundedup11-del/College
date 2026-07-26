import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Returns a learner's profile + their activity inside a given afterschool.
 * Only the school's owner (or platform staff) may view it. The owner cannot
 * read the students table directly (RLS), so this runs with the service role
 * after verifying ownership.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "as-member-profile"), 60, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { memberId } = await req.json();
    if (!memberId) return NextResponse.json({ error: "memberId required" }, { status: 400 });

    const { data: member } = await supabaseAdmin
      .from("afterschool_members")
      .select("id, afterschool_id, student_id, status, created_at")
      .eq("id", memberId)
      .maybeSingle();
    if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

    const { data: school } = await supabaseAdmin
      .from("afterschools")
      .select("id, owner_id")
      .eq("id", (member as any).afterschool_id)
      .maybeSingle();

    // Verify the caller owns this school (or is staff).
    let allowed = !!school && (school as any).owner_id === userId;
    if (!allowed) {
      const { data: me } = await supabaseAdmin.from("students").select("role").eq("id", userId).maybeSingle();
      allowed = ["admin", "instructor"].includes((me as any)?.role) && (me as any)?.role === "admin";
    }
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const studentId = (member as any).student_id;
    const afterschoolId = (member as any).afterschool_id;

    const [{ data: profile }, { data: progress }, { data: subs }, { data: assignments }] = await Promise.all([
      supabaseAdmin.from("students").select("full_name, first_name, last_name, email, avatar_url, location, enrolled_at").eq("id", studentId).maybeSingle(),
      supabaseAdmin.from("afterschool_class_progress").select("post_id").eq("afterschool_id", afterschoolId).eq("student_id", studentId),
      supabaseAdmin.from("afterschool_submissions").select("assignment_id, content, file_url, score, feedback, graded, created_at").eq("afterschool_id", afterschoolId).eq("student_id", studentId),
      supabaseAdmin.from("afterschool_assignments").select("id, title, points").eq("afterschool_id", afterschoolId),
    ]);

    const titleById: Record<string, { title: string; points: number | null }> = {};
    (assignments || []).forEach((a: any) => { titleById[a.id] = { title: a.title, points: a.points }; });

    const submissions = (subs || []).map((s: any) => ({
      assignment_title: titleById[s.assignment_id]?.title || "Assignment",
      points: titleById[s.assignment_id]?.points ?? 100,
      score: s.score,
      graded: s.graded,
      file_url: s.file_url,
      created_at: s.created_at,
    }));

    const p = (profile as any) || {};
    return NextResponse.json({
      profile: {
        full_name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || null,
        email: p.email || null,
        avatar_url: p.avatar_url || null,
        location: p.location || null,
        enrolled_at: p.enrolled_at || null,
      },
      stats: {
        classesCompleted: (progress || []).length,
        submissionsCount: submissions.length,
        joinedAt: (member as any).created_at,
        status: (member as any).status,
      },
      submissions,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
