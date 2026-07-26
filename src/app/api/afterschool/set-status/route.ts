import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Admin/staff sets an afterschool's status (approve/reject/suspend/reinstate) and
 * notifies the owner. Verifies the caller is platform staff (admin/instructor).
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "as-set-status"), 60, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: me } = await supabaseAdmin.from("students").select("role").eq("id", userId).maybeSingle();
    const role = (me as { role?: string } | null)?.role;
    if (role !== "admin" && role !== "instructor") {
      return NextResponse.json({ error: "Forbidden: staff only" }, { status: 403 });
    }

    const { afterschoolId, status } = await req.json();
    if (!afterschoolId || !["approved", "rejected", "suspended", "pending"].includes(status)) {
      return NextResponse.json({ error: "afterschoolId and a valid status are required" }, { status: 400 });
    }

    const { data: school } = await supabaseAdmin
      .from("afterschools")
      .select("id, name, owner_id, slug")
      .eq("id", afterschoolId)
      .maybeSingle();
    if (!school) return NextResponse.json({ error: "Afterschool not found" }, { status: 404 });

    const { data: owner } = await supabaseAdmin.from("students").select("email, full_name").eq("id", (school as any).owner_id).maybeSingle();

    await supabaseAdmin.from("afterschools").update({ status }).eq("id", afterschoolId);

    const messages: Record<string, string> = {
      approved: `🎉 Your afterschool "${(school as any).name}" is now live! Learners can find and join it.`,
      rejected: `Your afterschool "${(school as any).name}" was not approved at this time.`,
      suspended: `Your afterschool "${(school as any).name}" has been suspended. Contact support for details.`,
      pending: `Your afterschool "${(school as any).name}" is back under review.`,
    };
    await supabaseAdmin.from("notifications").insert({
      user_id: (school as any).owner_id,
      title: status === "approved" ? "Afterschool approved 🎉" : `Afterschool ${status}`,
      message: messages[status],
      type: status === "approved" ? "success" : "info",
      link: "/afterschool/manage",
    });

    if (owner?.email) {
      await sendEmail({
        to: owner.email,
        subject: status === "approved" ? `Your afterschool is now live!` : `Update on your afterschool status`,
        html: wrapEmail(
          `Afterschool Status Update`,
          `<p>Hi ${owner.full_name || "Instructor"},</p>
           <p>${messages[status]}</p>
           <div style="margin:24px 0">
             <a href="${getSiteUrl()}/afterschool/manage" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">Open Dashboard</a>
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
