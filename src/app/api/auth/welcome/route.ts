import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/welcome
 * Sends a branded welcome email to a newly registered student.
 * Called from the client after supabase.auth.signUp() succeeds.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "welcome-email"), 5, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

    const { email, firstName } = await req.json();
    if (!email) return NextResponse.json({ error: "email is required" }, { status: 400 });

    const name = firstName || email.split("@")[0];
    let siteUrl = "";
    try { siteUrl = getSiteUrl(); } catch { /* optional */ }

    const dashboardUrl = siteUrl ? `${siteUrl}/dashboard` : "";
    const coursesUrl = siteUrl ? `${siteUrl}/catalog` : "";

    await sendEmail({
      to: email,
      subject: `Welcome to Tomorrow Skills — Your journey starts now 🚀`,
      html: wrapEmail(
        `Welcome, ${escapeHtml(name)}!`,
        `<p style="font-size:16px;line-height:1.7">You've just joined <strong>Tomorrow Skills</strong> — an enterprise-level learning platform where real skills are built and verified credentials are earned.</p>

        <p style="font-size:15px;line-height:1.7;color:#374151">Here's what you have access to right now:</p>

        <table style="width:100%;margin:8px 0 24px;border-spacing:0">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px">
              <span style="font-size:20px;margin-right:12px">🪙</span>
              <strong style="color:#111">100 T-Coins</strong> — credited to your wallet to unlock your first course for free
            </td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px">
              <span style="font-size:20px;margin-right:12px">🎓</span>
              <strong style="color:#111">Verified Certificates</strong> — earn real blockchain-backed credentials
            </td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px">
              <span style="font-size:20px;margin-right:12px">📈</span>
              <strong style="color:#111">Strict Progression</strong> — complete lessons in order, just like Coursera
            </td>
          </tr>
          <tr>
            <td style="padding:10px 0;font-size:14px">
              <span style="font-size:20px;margin-right:12px">🔥</span>
              <strong style="color:#111">Daily Streaks</strong> — log in daily to earn bonus T-Coins
            </td>
          </tr>
        </table>

        ${dashboardUrl ? `
        <p style="margin:28px 0 8px;text-align:center">
          <a href="${dashboardUrl}" style="background:#0b0b0f;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:700;font-size:15px;display:inline-block">Go to My Dashboard →</a>
        </p>` : ""}

        ${coursesUrl ? `<p style="text-align:center;margin:12px 0 0"><a href="${coursesUrl}" style="color:#4f46e5;font-weight:600;font-size:14px">Browse all courses</a></p>` : ""}

        <p style="font-size:13px;color:#6b7280;margin-top:32px;padding-top:16px;border-top:1px solid #f0f0f0">
          Questions? Reply to this email or contact us at <a href="mailto:support@tomorrowskills.co.za" style="color:#4f46e5">support@tomorrowskills.co.za</a>
        </p>`
      ),
    });

    // Also send an internal in-app notification
    const { data: student } = await supabaseAdmin
      .from("students")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (student?.id) {
      await supabaseAdmin.from("notifications").insert({
        user_id: student.id,
        title: "🎉 Welcome to Tomorrow Skills!",
        message: `Your account is active. You have 100 T-Coins in your wallet ready to unlock your first course. Visit the Catalog to get started!`,
        type: "success",
        link: "/catalog",
      });
    }

    return NextResponse.json({ sent: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
