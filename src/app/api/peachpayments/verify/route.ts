import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey, getSiteUrl } from "@/lib/env";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

/**
 * Send an enrollment/receipt email after a successful payment.
 * Best-effort: never throws, no-ops without RESEND_API_KEY.
 */
async function sendEnrollmentEmail(opts: {
  email: string | undefined;
  name: string;
  courseId: string;
  amount: number;
}) {
  if (!opts.email) return;
  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("title")
    .eq("id", opts.courseId)
    .maybeSingle();
  const courseTitle = course?.title || opts.courseId;
  let siteUrl = "";
  try { siteUrl = getSiteUrl(); } catch { /* optional */ }
  const coursesUrl = siteUrl ? `${siteUrl}/dashboard/courses` : "";
  const amountLine =
    opts.amount > 0
      ? `<p style="font-size:15px;line-height:1.6">Amount paid: <strong>R${opts.amount.toLocaleString()}</strong></p>`
      : "";
  await sendEmail({
    to: opts.email,
    subject: `You're enrolled in ${courseTitle}`,
    html: wrapEmail(
      "Enrollment confirmed",
      `<p style="font-size:15px;line-height:1.6">Hi ${escapeHtml(opts.name)},</p>
       <p style="font-size:15px;line-height:1.6">You're now enrolled in <strong>${escapeHtml(courseTitle)}</strong>.</p>
       ${amountLine}
       ${coursesUrl ? `<p style="margin:24px 0"><a href="${coursesUrl}" style="background:#0b0b0f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;display:inline-block">Start learning</a></p>` : ""}`
    ),
  });
}

export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "pay-verify"), 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const { courseId, checkoutId } = await req.json();

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    // Anon client only to verify the caller's identity from their token.
    const supabase = createClient(getSupabaseUrl(), getSupabaseAnonKey());

    // Verify the token by passing it directly to getUser()
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      console.error("Auth error:", authError?.message);
      return NextResponse.json({ error: "Unauthorized - please log in" }, { status: 401 });
    }

    const PEACH_ENTITY_ID = process.env.PEACH_ENTITY_ID;
    const PEACH_SECRET = process.env.PEACH_SECRET;

    // SIMULATION MODE
    if (!PEACH_ENTITY_ID || !PEACH_SECRET || (checkoutId && checkoutId.startsWith("sim_"))) {
      const { error } = await supabaseAdmin.from("enrollments").upsert({
        student_id: user.id,
        course_id: courseId,
        status: "active",
      }, { onConflict: "student_id, course_id" });
      if (error) throw error;

      // Record the payment in the payments table (service role bypasses RLS).
      await supabaseAdmin.from("payments").insert({
        user_id: user.id,
        course_id: courseId,
        amount: 0,
        currency: "ZAR",
        status: "completed",
        provider: "simulation",
        reference: checkoutId || null,
        metadata: {
          name: user.user_metadata?.full_name || user.email,
          checkout_id: checkoutId
        },
      });

      const simName = user.user_metadata?.full_name || user.email?.split("@")[0] || "Student";
      await sendEnrollmentEmail({ email: user.email, name: simName, courseId, amount: 0 });

      return NextResponse.json({ success: true, message: "Simulated payment successful. Enrolled." });
    }

    // REAL MODE: Verify with Peach V2 status API
    const url = `https://secure.peachpayments.com/v2/checkout/${checkoutId}`;
    console.log("Verifying payment at:", url);

    const response = await fetch(url, {
      method: "GET",
      headers: { "Authorization": `Bearer ${PEACH_SECRET}` },
    });

    const data = await response.json();
    console.log("Peach verify response:", JSON.stringify(data));

    const isSuccess =
      data.result?.code &&
      /^(000\.000\.|000\.100\.1|000\.200\.|000\.300\.)/.test(data.result.code);

    if (!isSuccess) {
      const errorMsg = data.result?.description || data.message || "Payment not completed";
      return NextResponse.json({ success: false, error: errorMsg });
    }

    // Enroll the student (service role bypasses RLS).
    const { error } = await supabaseAdmin.from("enrollments").upsert({
      student_id: user.id,
      course_id: courseId,
      status: "active",
    }, { onConflict: "student_id, course_id" });
    if (error) throw error;

    // Record the real payment in the payments table.
    await supabaseAdmin.from("payments").insert({
      user_id: user.id,
      course_id: courseId,
      amount: data.amount || 0,
      currency: "ZAR",
      status: "completed",
      provider: "peachpayments",
      reference: checkoutId || null,
      metadata: { name: user.user_metadata?.full_name || user.email, checkout_id: checkoutId, result_code: data.result?.code },
    });

    const realName = user.user_metadata?.full_name || user.email?.split("@")[0] || "Student";
    await sendEnrollmentEmail({ email: user.email, name: realName, courseId, amount: Number(data.amount) || 0 });

    return NextResponse.json({ success: true, message: "Payment verified. Enrolled successfully." });

  } catch (error) {
    console.error("PeachPayments Verify Error:", error);
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
