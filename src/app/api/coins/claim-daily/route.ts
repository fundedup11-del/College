import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { userFromToken, adjustCoins } from "@/lib/coins";
import { rateLimit, clientKeyFromRequest } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Daily login bonus. +10 base, with a streak: a 7-day streak grants a +40 bonus.
 * Claimable once per calendar day (UTC).
 */
export async function POST(req: Request) {
  try {
    const rl = rateLimit(clientKeyFromRequest(req, "coins-daily"), 20, 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "").trim();
    const userId = await userFromToken(token);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: me } = await supabaseAdmin
      .from("students")
      .select("last_daily_claim, daily_streak")
      .eq("id", userId)
      .maybeSingle();

    const today = new Date().toISOString().slice(0, 10);
    const last = (me as { last_daily_claim?: string | null } | null)?.last_daily_claim || null;
    if (last === today) {
      return NextResponse.json({ error: "Already claimed today. Come back tomorrow!", alreadyClaimed: true }, { status: 400 });
    }

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const prevStreak = (me as { daily_streak?: number } | null)?.daily_streak || 0;
    const streak = last === yesterday ? prevStreak + 1 : 1;

    let reward = 10;
    let note = "Daily login bonus";
    if (streak % 7 === 0) {
      reward += 40;
      note = "7-day streak bonus!";
    }

    await supabaseAdmin.from("students").update({ last_daily_claim: today, daily_streak: streak }).eq("id", userId);
    const res = await adjustCoins(userId, reward, "daily_login", note);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 500 });

    return NextResponse.json({ success: true, reward, streak, balance: res.balance, note });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
