import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Learner requests to join an afterschool. Creates a pending membership and
 * notifies the owner (server-side, since RLS blocks cross-user notifications).
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "as-join"), 20, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { afterschoolId } = await req.json();
    if (!afterschoolId) return NextResponse.json({ error: "afterschoolId required" }, { status: 400 });

    const { data: school } = await supabaseAdmin
      .from("afterschools")
      .select("id, name, owner_id, status, slug")
      .eq("id", afterschoolId)
      .maybeSingle();
    if (!school) return NextResponse.json({ error: "Afterschool not found" }, { status: 404 });
    if ((school as any).status !== "approved") return NextResponse.json({ error: "This afterschool isn't open yet." }, { status: 400 });
    if ((school as any).owner_id === userId) return NextResponse.json({ error: "You own this afterschool." }, { status: 400 });

    const { data: existing } = await supabaseAdmin
      .from("afterschool_members")
      .select("id, status")
      .eq("afterschool_id", afterschoolId)
      .eq("student_id", userId)
      .maybeSingle();
    if (existing && (existing as any).status === "approved") return NextResponse.json({ ok: true, status: "approved" });
    if (existing && (existing as any).status === "pending") return NextResponse.json({ ok: true, status: "pending" });

    const { data: me } = await supabaseAdmin.from("students").select("full_name, email").eq("id", userId).maybeSingle();
    const name = (me as any)?.full_name || (me as any)?.email?.split("@")[0] || "A learner";

    // New request, or re-request after a prior rejection.
    await supabaseAdmin.from("afterschool_members").upsert(
      { afterschool_id: afterschoolId, student_id: userId, status: "pending", student_name: name, student_email: (me as any)?.email },
      { onConflict: "afterschool_id, student_id" }
    );

    const { data: owner } = await supabaseAdmin.from("students").select("email, full_name").eq("id", (school as any).owner_id).maybeSingle();

    await supabaseAdmin.from("notifications").insert({
      user_id: (school as any).owner_id,
      title: "👋 New join request",
      message: `${name} asked to join your afterschool "${(school as any).name}". Review it in your workspace.`,
      type: "info",
      link: "/afterschool/manage",
    });

    if (owner?.email) {
      await sendEmail({
        to: owner.email,
        subject: `New join request for ${(school as any).name}`,
        html: wrapEmail(
          `New Learner Request`,
          `<p>Hi ${owner.full_name || "Instructor"},</p>
           <p><strong>${escapeHtml(name)}</strong> has requested to join your afterschool <strong>${escapeHtml((school as any).name)}</strong>.</p>
           <p>Please log in to your dashboard to review and approve the request.</p>
           <div style="margin:24px 0">
             <a href="${getSiteUrl()}/afterschool/manage" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">Review Request</a>
           </div>`
        ),
      });
    }

    return NextResponse.json({ ok: true, status: "pending" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
