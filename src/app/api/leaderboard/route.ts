import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Public leaderboard (minimal public fields only — name + counts, no emails).
 * Two boards: most T-Coins, and most courses completed (by certificates earned).
 * Uses the service-role client because RLS prevents students reading other rows.
 */
export async function GET(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "leaderboard"), 60, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const [{ data: byCoins }, { data: certs }, { data: students }, { data: recentTx }] = await Promise.all([
      supabaseAdmin.from("students").select("id, full_name, email, t_coins").order("t_coins", { ascending: false }).limit(20),
      supabaseAdmin.from("certificates").select("student_id"),
      supabaseAdmin.from("students").select("id, full_name, email"),
      supabaseAdmin.from("coin_transactions").select("user_id, amount").gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()).gt("amount", 0),
    ]);

    const nameById: Record<string, string> = {};
    (students || []).forEach((s: any) => {
      nameById[s.id] = s.full_name || (s.email ? s.email.split("@")[0] : "Learner");
    });

    const completedCount: Record<string, number> = {};
    (certs || []).forEach((c: any) => {
      if (c.student_id) completedCount[c.student_id] = (completedCount[c.student_id] || 0) + 1;
    });

    const weeklyEarned: Record<string, number> = {};
    (recentTx || []).forEach((t: any) => {
      if (t.user_id) weeklyEarned[t.user_id] = (weeklyEarned[t.user_id] || 0) + t.amount;
    });

    const topCoins = (byCoins || []).map((s: any) => ({
      name: s.full_name || (s.email ? s.email.split("@")[0] : "Learner"),
      coins: s.t_coins ?? 0,
    }));

    const topLearners = Object.entries(completedCount)
      .map(([id, count]) => ({ name: nameById[id] || "Learner", completed: count }))
      .sort((a, b) => b.completed - a.completed)
      .slice(0, 20);

    const topWeekly = Object.entries(weeklyEarned)
      .map(([id, earned]) => ({ name: nameById[id] || "Learner", earned }))
      .sort((a, b) => b.earned - a.earned)
      .slice(0, 20);

    return NextResponse.json({ topCoins, topLearners, topWeekly });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
