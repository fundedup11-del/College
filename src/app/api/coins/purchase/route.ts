import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken, adjustCoins } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Unlock a course with T-Coins. Free courses (coin_cost 0) enroll instantly.
 * Paid-in-coins courses deduct the cost (server-side balance check) and enroll.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "coins-purchase"), 20, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { courseId } = await req.json();
    if (!courseId) return NextResponse.json({ error: "courseId is required" }, { status: 400 });

    // Already enrolled? Idempotent success.
    const { data: existing } = await supabaseAdmin
      .from("enrollments")
      .select("id")
      .eq("student_id", userId)
      .eq("course_id", courseId)
      .maybeSingle();
    if (existing) return NextResponse.json({ success: true, alreadyEnrolled: true });

    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("title, coin_cost")
      .eq("id", courseId)
      .maybeSingle();
    if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

    const cost = Number((course as { coin_cost?: number }).coin_cost) || 0;

    if (cost > 0) {
      const debit = await adjustCoins(userId, -cost, "course_purchase", `Unlocked "${(course as any).title || courseId}"`, undefined);
      if (!debit.ok) {
        return NextResponse.json({ error: debit.error || "Not enough T-Coins", insufficient: true }, { status: 400 });
      }
    }

    const { error: enrollErr } = await supabaseAdmin
      .from("enrollments")
      .upsert({ student_id: userId, course_id: courseId, status: "active" }, { onConflict: "student_id, course_id" });
    if (enrollErr) {
      // Refund on enrollment failure.
      if (cost > 0) await adjustCoins(userId, cost, "refund", "Refund — enrollment failed");
      return NextResponse.json({ error: enrollErr.message }, { status: 500 });
    }

    await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      title: "🎉 Course unlocked!",
      message: `You unlocked "${(course as any).title || courseId}"${cost > 0 ? ` for ${cost} T-Coins` : " for free"}. Start learning now!`,
      type: "success",
      link: "/dashboard/courses",
    });

    const { data: student } = await supabaseAdmin.from("students").select("email, full_name").eq("id", userId).maybeSingle();
    if (student?.email) {
      await sendEmail({
        to: student.email,
        subject: `You unlocked ${(course as any).title || "a new course"}`,
        html: wrapEmail(
          `Course Unlocked`,
          `<p>Hi ${student.full_name || "Learner"},</p>
           <p>You have successfully unlocked the course <strong>${escapeHtml((course as any).title || courseId)}</strong>${cost > 0 ? ` for ${cost} T-Coins` : " for free"}.</p>
           <p>Your enrollment is now active and you can start learning immediately.</p>
           <div style="margin:24px 0">
             <a href="${getSiteUrl()}/dashboard/courses" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">Start Learning</a>
           </div>`
        ),
      });
    }

    return NextResponse.json({ success: true, cost });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
