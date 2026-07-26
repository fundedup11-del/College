import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import crypto from "crypto";

/**
 * PeachPayments Webhook Handler
 * 
 * PeachPayments sends POST notifications to this endpoint when:
 * - A payment is completed
 * - A payment fails
 * - A refund is processed
 * 
 * To configure: In your PeachPayments dashboard, set the webhook URL to:
 *   https://your-domain.com/api/peachpayments/webhook
 */
export async function POST(req: Request) {
  try {
    const body = await req.text();
    const signature = req.headers.get("X-Peach-Signature") || "";
    const PEACH_SECRET = process.env.PEACH_SECRET || "";
    const PEACH_WEBHOOK_SECRET = process.env.PEACH_WEBHOOK_SECRET || PEACH_SECRET;

    // Validate webhook signature (HMAC-SHA256)
    if (PEACH_WEBHOOK_SECRET) {
      const expected = crypto
        .createHmac("sha256", PEACH_WEBHOOK_SECRET)
        .update(body)
        .digest("hex");
      if (signature && signature !== expected) {
        console.warn("Webhook signature mismatch — possible forgery attempt.");
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    const data = JSON.parse(body);
    console.log("PeachPayments Webhook received:", JSON.stringify(data));

    const supabase = supabaseAdmin;

    const checkoutId = data.checkoutId || data.id;
    const resultCode = data.result?.code || "";
    const isSuccess = /^(000\.000\.|000\.100\.1|000\.200\.|000\.300\.)/.test(resultCode);
    const isFailed = /^(000\.39\.|800\.)/.test(resultCode);

    // Extract merchant transaction id to get course and user info
    // Format: course_{courseId}_{timestamp}
    const merchantId: string = data.merchantTransactionId || "";
    const parts = merchantId.split("_");
    const courseId = parts.length >= 2 ? parts[1] : null;

    if (!courseId) {
      console.warn("No courseId found in merchantTransactionId:", merchantId);
      return NextResponse.json({ received: true });
    }

    if (isSuccess) {
      // Find enrollment by checkout reference
      const { data: paymentRecord } = await supabase
        .from("payments")
        .select("user_id, course_id")
        .eq("metadata->>checkout_id", checkoutId)
        .maybeSingle();

      const userId = paymentRecord?.user_id;

      if (userId) {
        // Ensure enrollment exists
        await supabase.from("enrollments").upsert({
          student_id: userId,
          course_id: courseId,
          status: "active",
        }, { onConflict: "student_id, course_id" });

        // Update payment status to completed
        await supabase.from("payments")
          .update({
            status: "completed",
            provider: "peachpayments",
            metadata: { ...paymentRecord, checkout_id: checkoutId, result_code: resultCode }
          })
          .eq("metadata->>checkout_id", checkoutId);

        // Send notification to student
        await supabase.from("notifications").insert({
          user_id: userId,
          title: "Payment Confirmed ✅",
          message: `Your payment was successful! You are now enrolled in the course. Happy learning! 🎓`,
          type: "success",
          link: "/dashboard/courses"
        });

        // Send enrollment email (no-ops gracefully without RESEND_API_KEY).
        try {
          const [{ data: student }, { data: course }] = await Promise.all([
            supabase.from("students").select("email, full_name").eq("id", userId).maybeSingle(),
            supabase.from("courses").select("title").eq("id", courseId).maybeSingle(),
          ]);
          if (student?.email) {
            const courseTitle = course?.title || courseId;
            const name = student.full_name || student.email.split("@")[0];
            let siteUrl = "";
            try { siteUrl = getSiteUrl(); } catch { /* optional */ }
            const coursesUrl = siteUrl ? `${siteUrl}/dashboard/courses` : "";
            await sendEmail({
              to: student.email,
              subject: `You're enrolled in ${courseTitle}`,
              html: wrapEmail(
                "Enrollment confirmed",
                `<p style="font-size:15px;line-height:1.6">Hi ${escapeHtml(name)},</p>
                 <p style="font-size:15px;line-height:1.6">Your payment was successful and you're now enrolled in <strong>${escapeHtml(courseTitle)}</strong>.</p>
                 ${coursesUrl ? `<p style="margin:24px 0"><a href="${coursesUrl}" style="background:#0b0b0f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;display:inline-block">Start learning</a></p>` : ""}`
              ),
            });
          }
        } catch (emailErr) {
          console.error("Webhook enrollment email failed:", emailErr);
        }

        console.log(`✅ Webhook: Enrolled user ${userId} in course ${courseId}`);
      }
    } else if (isFailed) {
      console.log("❌ Webhook: Payment failed for checkoutId:", checkoutId);
      
      // Update payment status if record exists
      await supabase.from("payments")
        .update({ status: "failed" })
        .eq("metadata->>checkout_id", checkoutId);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook Error:", error);
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
