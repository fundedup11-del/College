import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Afterschool owner approves/declines a join request. Verifies the caller owns
 * the afterschool, updates the membership (service-role), and notifies the learner.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "as-approve-member"), 60, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { memberId, status } = await req.json();
    if (!memberId || !["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "memberId and a valid status are required" }, { status: 400 });
    }

    const { data: member } = await supabaseAdmin
      .from("afterschool_members")
      .select("id, afterschool_id, student_id, student_email, student_name")
      .eq("id", memberId)
      .maybeSingle();
    if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

    const { data: school } = await supabaseAdmin
      .from("afterschools")
      .select("id, name, owner_id, slug")
      .eq("id", (member as any).afterschool_id)
      .maybeSingle();
    if (!school || (school as any).owner_id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await supabaseAdmin.from("afterschool_members").update({ status }).eq("id", memberId);

    await supabaseAdmin.from("notifications").insert({
      user_id: (member as any).student_id,
      title: status === "approved" ? `🎉 Approved: ${(school as any).name}` : `Update from ${(school as any).name}`,
      message: status === "approved"
        ? `You're in! ${(school as any).name} approved your request. Open it to start learning.`
        : `Your request to join ${(school as any).name} was declined.`,
      type: status === "approved" ? "success" : "info",
      link: `/afterschool/${(school as any).slug || ""}`,
    });

    if (status === "approved" && (member as any).student_email) {
      await sendEmail({
        to: (member as any).student_email,
        subject: `You've been approved to join ${(school as any).name}`,
        html: wrapEmail(
          `Welcome to ${(school as any).name}!`,
          `<p>Hi ${(member as any).student_name || "there"},</p>
           <p>Your request to join <strong>${escapeHtml((school as any).name)}</strong> has been approved by the instructor.</p>
           <p>You can now access all private classrooms, lessons, and discussions within the afterschool.</p>
           <div style="margin:24px 0">
             <a href="${getSiteUrl()}/afterschool/${(school as any).slug || ""}" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">Enter Afterschool</a>
           </div>`
        ),
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
