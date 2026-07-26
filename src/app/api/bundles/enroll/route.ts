import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseUrl, getSupabaseAnonKey, getSiteUrl } from "@/lib/env";
import { mapBundle, isBundleFree } from "@/lib/bundles";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Enroll the authenticated user in every course of a bundle.
 *
 * For free bundles this completes immediately (the catalog can call it directly).
 * For paid bundles the caller should complete payment first; this route still
 * records a completed payment row server-side so admin revenue reflects it.
 *
 * Server-authoritative: enrollments + payment are written with the service-role
 * client after verifying the caller's bearer token.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "bundle-enroll"), 10, 60_000);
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

    const { bundleId } = await req.json();
    if (!bundleId) {
      return NextResponse.json({ error: "bundleId is required" }, { status: 400 });
    }

    const userClient = createClient(getSupabaseUrl(), getSupabaseAnonKey());
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: bundleRow } = await supabaseAdmin
      .from("bundles")
      .select("id, name, price, description, course_ids, active")
      .eq("id", bundleId)
      .maybeSingle();

    if (!bundleRow) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
    }

    const bundle = mapBundle(bundleRow as Record<string, unknown>);
    if (!bundle.active) {
      return NextResponse.json({ error: "Bundle is not available" }, { status: 400 });
    }
    if (bundle.courseIds.length === 0) {
      return NextResponse.json({ error: "Bundle has no courses" }, { status: 400 });
    }

    // Enroll in every course (idempotent upsert per course).
    const rows = bundle.courseIds.map((courseId) => ({
      student_id: user.id,
      course_id: courseId,
      status: "active" as const,
    }));
    const { error: enrollErr } = await supabaseAdmin
      .from("enrollments")
      .upsert(rows, { onConflict: "student_id, course_id" });
    if (enrollErr) {
      return NextResponse.json({ error: enrollErr.message }, { status: 500 });
    }

    // Record a payment row for revenue reporting.
    const numericAmount = Number((bundle.price || "").replace(/[^0-9.]/g, "")) || 0;
    await supabaseAdmin.from("payments").insert({
      user_id: user.id,
      course_id: null,
      amount: isBundleFree(bundle.price) ? 0 : numericAmount,
      currency: "ZAR",
      plan: "bundle",
      status: "completed",
      provider: isBundleFree(bundle.price) ? "simulation" : "peachpayments",
      reference: `bundle_${bundle.id}_${Date.now()}`,
      metadata: { bundle_id: bundle.id, bundle_name: bundle.name, course_ids: bundle.courseIds },
    });

    await supabaseAdmin.from("notifications").insert({
      user_id: user.id,
      title: "📦 Bundle unlocked!",
      message: `You now have access to all ${bundle.courseIds.length} courses in "${bundle.name}".`,
      type: "success",
      link: "/dashboard/courses",
    });

    // Email confirmation (no-ops gracefully without RESEND_API_KEY).
    try {
      const { data: student } = await supabaseAdmin
        .from("students")
        .select("email, full_name")
        .eq("id", user.id)
        .maybeSingle();
      const email = student?.email || user.email;
      if (email) {
        const name = student?.full_name || email.split("@")[0];
        let siteUrl = "";
        try { siteUrl = getSiteUrl(); } catch { /* optional */ }
        const coursesUrl = siteUrl ? `${siteUrl}/dashboard/courses` : "";
        await sendEmail({
          to: email,
          subject: `You unlocked the ${bundle.name} bundle`,
          html: wrapEmail(
            "Bundle unlocked",
            `<p style="font-size:15px;line-height:1.6">Hi ${escapeHtml(name)},</p>
             <p style="font-size:15px;line-height:1.6">You now have access to all ${bundle.courseIds.length} courses in <strong>${escapeHtml(bundle.name)}</strong>.</p>
             ${coursesUrl ? `<p style="margin:24px 0"><a href="${coursesUrl}" style="background:#0b0b0f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;display:inline-block">Start learning</a></p>` : ""}`
          ),
        });
      }
    } catch (emailErr) {
      console.error("Bundle email failed:", emailErr);
    }

    return NextResponse.json({ success: true, enrolled: bundle.courseIds.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
