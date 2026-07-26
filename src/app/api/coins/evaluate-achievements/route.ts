import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken, adjustCoins } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";
import { sendEmail, wrapEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Catalog of achievements (server-authoritative). */
const ACHIEVEMENTS: { key: string; title: string; desc: string; coins: number }[] = [
  { key: "first_lesson", title: "First Steps", desc: "Complete your first lesson", coins: 20 },
  { key: "explorer_3", title: "Explorer", desc: "Enroll in 3 courses", coins: 30 },
  { key: "quiz_ace", title: "Quiz Ace", desc: "Score 100% on a quiz", coins: 30 },
  { key: "first_course", title: "Graduate", desc: "Earn your first certificate", coins: 50 },
  { key: "streak_7", title: "On Fire", desc: "Reach a 7-day login streak", coins: 50 },
  { key: "scholar_5", title: "Scholar", desc: "Earn 5 certificates", coins: 150 },
];

/**
 * Evaluate the caller's stats and award any newly-earned achievements (idempotent),
 * granting the associated T-Coins. Returns earned keys + any newly awarded.
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "achievements"), 30, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [{ data: progress }, { count: certCount }, { count: enrollCount }, { data: me }, { data: quizAce }, { data: already }] = await Promise.all([
      supabaseAdmin.from("user_progress").select("completed_lessons").eq("student_id", userId),
      supabaseAdmin.from("certificates").select("id", { count: "exact", head: true }).eq("student_id", userId),
      supabaseAdmin.from("enrollments").select("id", { count: "exact", head: true }).eq("student_id", userId),
      supabaseAdmin.from("students").select("daily_streak, email, full_name").eq("id", userId).maybeSingle(),
      supabaseAdmin.from("quiz_results").select("id").eq("student_id", userId).eq("score", 100).limit(1),
      supabaseAdmin.from("achievements").select("key").eq("user_id", userId),
    ]);

    const lessonsDone = (progress || []).reduce((n: number, r: any) => n + ((r.completed_lessons || []).length), 0);
    const certs = certCount ?? 0;
    const enrolls = enrollCount ?? 0;
    const streak = (me as { daily_streak?: number } | null)?.daily_streak ?? 0;
    const hasQuizAce = (quizAce || []).length > 0;
    const earnedKeys = new Set((already || []).map((a: any) => a.key));

    const meets: Record<string, boolean> = {
      first_lesson: lessonsDone >= 1,
      explorer_3: enrolls >= 3,
      quiz_ace: hasQuizAce,
      first_course: certs >= 1,
      streak_7: streak >= 7,
      scholar_5: certs >= 5,
    };

    const newlyAwarded: { key: string; title: string; coins: number }[] = [];
    for (const a of ACHIEVEMENTS) {
      if (meets[a.key] && !earnedKeys.has(a.key)) {
        const { data: inserted } = await supabaseAdmin
          .from("achievements")
          .upsert({ user_id: userId, key: a.key, coins: a.coins }, { onConflict: "user_id, key", ignoreDuplicates: true })
          .select();
        if (inserted && inserted.length > 0) {
          await adjustCoins(userId, a.coins, "achievement", `Achievement unlocked: ${a.title}`);
          await supabaseAdmin.from("notifications").insert({
            user_id: userId,
            title: `🏆 Achievement unlocked: ${a.title}`,
            message: `${a.desc} — you earned ${a.coins} T-Coins!`,
            type: "success",
            link: "/dashboard/progress",
          });

          if ((me as any)?.email) {
            // Fire and forget email
            sendEmail({
              to: (me as any).email,
              subject: `Achievement unlocked: ${a.title}`,
              html: wrapEmail(
                `Achievement Unlocked`,
                `<p>Hi ${(me as any).full_name || "Learner"},</p>
                 <p>Congratulations! You just unlocked the <strong>${a.title}</strong> achievement.</p>
                 <p><em>${a.desc}</em></p>
                 <p>You have been awarded <strong>${a.coins} T-Coins</strong> for this milestone. Keep up the great work!</p>
                 <div style="margin:24px 0">
                   <a href="${getSiteUrl()}/dashboard/progress" style="background:#111;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;font-weight:600">View Achievements</a>
                 </div>`
              ),
            }).catch(console.error);
          }

          newlyAwarded.push({ key: a.key, title: a.title, coins: a.coins });
          earnedKeys.add(a.key);
        }
      }
    }

    return NextResponse.json({ earned: Array.from(earnedKeys), newlyAwarded });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
