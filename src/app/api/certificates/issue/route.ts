import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey, getSiteUrl } from "@/lib/env";
import { generateVerificationHash } from "@/lib/certificates";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { adjustCoins } from "@/lib/coins";

export const dynamic = "force-dynamic";

/**
 * Certificate Issuance API Route (server-authoritative).
 *
 * A certificate is a credential, so it must never be mintable purely from the
 * client. This route:
 *   1. Identifies the caller from their bearer token.
 *   2. Confirms — server-side, via the service-role client — that a genuine
 *      passing exam_results row exists for that user + exam.
 *   3. Issues (upserts) the certificate and sends an in-app notification.
 *
 * Without a real passing exam result, no certificate is issued.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "cert-issue"), 10, 60_000);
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

    const { courseId, levelId, examId } = await req.json();
    if (!courseId || !levelId || !examId) {
      return NextResponse.json(
        { error: "courseId, levelId and examId are required" },
        { status: 400 }
      );
    }

    // Resolve the caller's identity from their access token.
    const userClient = createClient(getSupabaseUrl(), getSupabaseAnonKey());
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Server-side proof of eligibility: a passing exam result must exist.
    const { data: passing } = await supabaseAdmin
      .from("exam_results")
      .select("id")
      .eq("student_id", user.id)
      .eq("exam_id", examId)
      .eq("passed", true)
      .limit(1)
      .maybeSingle();

    if (!passing) {
      return NextResponse.json(
        { error: "No passing exam result found for this exam." },
        { status: 403 }
      );
    }

    // Idempotency: return the existing certificate if already issued.
    const { data: existing } = await supabaseAdmin
      .from("certificates")
      .select("id, verification_hash")
      .eq("student_id", user.id)
      .eq("level_id", levelId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ certificate: existing, issued: false });
    }

    // Gather denormalized display fields.
    const [courseSnap, levelSnap, profileSnap] = await Promise.all([
      supabaseAdmin.from("courses").select("title").eq("id", courseId).maybeSingle(),
      supabaseAdmin.from("course_levels").select("name").eq("id", levelId).maybeSingle(),
      supabaseAdmin.from("students").select("full_name, email").eq("id", user.id).maybeSingle(),
    ]);

    const courseTitle = courseSnap.data?.title || courseId;
    const levelName = levelSnap.data?.name || "Level";
    const certTitle = `${levelName} Certificate`;
    const studentName =
      profileSnap.data?.full_name ||
      profileSnap.data?.email?.split("@")[0] ||
      user.email?.split("@")[0] ||
      "Student";

    const { data: cert, error: certError } = await supabaseAdmin
      .from("certificates")
      .upsert(
        {
          student_id: user.id,
          course_id: courseId,
          level_id: levelId,
          cert_title: certTitle,
          student_name: studentName,
          course_title: courseTitle,
          level_name: levelName,
          verification_hash: generateVerificationHash(),
          issued_date: new Date().toISOString(),
        },
        { onConflict: "student_id, level_id" }
      )
      .select()
      .maybeSingle();

    if (certError) {
      return NextResponse.json({ error: certError.message }, { status: 500 });
    }

    await supabaseAdmin.from("notifications").insert({
      user_id: user.id,
      title: "🎓 Certificate Earned!",
      message: `Congratulations! You have earned the "${certTitle}" for ${courseTitle}. Download it from the Certificates page.`,
      type: "certificate",
      link: "/dashboard/certificates",
    });

    // Email the certificate notification (no-ops gracefully without RESEND_API_KEY).
    const recipientEmail = profileSnap.data?.email || user.email;
    if (recipientEmail) {
      let siteUrl = "";
      try { siteUrl = getSiteUrl(); } catch { /* optional */ }
      const certUrl = siteUrl ? `${siteUrl}/dashboard/certificates` : "";
      await sendEmail({
        to: recipientEmail,
        subject: `🎓 You earned the ${certTitle}`,
        html: wrapEmail(
          "Congratulations!",
          `<p style="font-size:15px;line-height:1.6">Hi ${escapeHtml(studentName)},</p>
           <p style="font-size:15px;line-height:1.6">You've earned the <strong>${escapeHtml(certTitle)}</strong> for <strong>${escapeHtml(courseTitle)}</strong>.</p>
           ${certUrl ? `<p style="margin:24px 0"><a href="${certUrl}" style="background:#0b0b0f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;display:inline-block">View your certificate</a></p>` : ""}
           <p style="font-size:13px;color:#666">Keep up the great work.</p>`
        ),
      });
    }

    // Course-completion reward — credit T-Coins for earning the credential so
    // dedicated free learners keep earning enough to unlock more courses.
    const COMPLETION_REWARD = 100;
    await adjustCoins(user.id, COMPLETION_REWARD, "course_completion", `Completed ${levelName} — ${courseTitle}`);
    await supabaseAdmin.from("notifications").insert({
      user_id: user.id,
      title: `🪙 +${COMPLETION_REWARD} T-Coins earned!`,
      message: `You earned ${COMPLETION_REWARD} T-Coins for completing ${levelName}. Spend them to unlock your next course.`,
      type: "success",
      link: "/dashboard/wallet",
    });

    return NextResponse.json({ certificate: cert, issued: true, reward: COMPLETION_REWARD });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
