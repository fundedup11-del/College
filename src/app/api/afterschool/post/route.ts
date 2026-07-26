import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail, escapeHtml } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Owner publishes a class/announcement/material. Verifies ownership, inserts the
 * post, and notifies every approved member so the school feels alive.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "as-post"), 40, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { afterschoolId, type, title, content, video_url, file_url, file_name } = await req.json();
    if (!afterschoolId || !title?.trim()) {
      return NextResponse.json({ error: "afterschoolId and title are required" }, { status: 400 });
    }

    const { data: school } = await supabaseAdmin
      .from("afterschools")
      .select("id, name, owner_id, slug")
      .eq("id", afterschoolId)
      .maybeSingle();
    if (!school || (school as any).owner_id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: post, error } = await supabaseAdmin
      .from("afterschool_posts")
      .insert({
        afterschool_id: afterschoolId,
        type: ["class", "announcement", "material"].includes(type) ? type : "class",
        title: title.trim(),
        content: content || null,
        video_url: (video_url || "").trim() || null,
        file_url: (file_url || "").trim() || null,
        file_name: (file_name || "").trim() || null,
      })
      .select()
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Notify approved members.
    const { data: members } = await supabaseAdmin
      .from("afterschool_members")
      .select("student_id, student_email, student_name")
      .eq("afterschool_id", afterschoolId)
      .eq("status", "approved");

    const label = type === "announcement" ? "📢 New announcement" : "📺 New class";
    const rows = (members || []).map((m: any) => ({
      user_id: m.student_id,
      title: `${label} in ${(school as any).name}`,
      message: `"${title.trim()}" was just posted. Open it to keep learning.`,
      type: "info",
      link: `/afterschool/${(school as any).slug || ""}`,
    }));
    if (rows.length > 0) {
      await supabaseAdmin.from("notifications").insert(rows);
      
      // Send emails
      for (const m of (members || [])) {
        if (m.student_email) {
          // Fire and forget email so it doesn't block the request if there are many members
          sendEmail({
            to: m.student_email,
            subject: `New ${type} in ${(school as any).name}`,
            html: wrapEmail(
              `New ${type.charAt(0).toUpperCase() + type.slice(1)}`,
              `<p>Hi ${m.student_name || "Learner"},</p>
               <p>Your instructor has posted a new ${type} in <strong>${escapeHtml((school as any).name)}</strong>:</p>
               <p style="font-weight:bold;font-size:16px;">${escapeHtml(title.trim())}</p>
               <div style="margin:24px 0">
                 <a href="${getSiteUrl()}/afterschool/${(school as any).slug || ""}" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">View on Tomorrow Skills</a>
               </div>`
            ),
          }).catch(console.error);
        }
      }
    }

    return NextResponse.json({ success: true, post, notified: rows.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
