"use client";

/**
 * Leaderboard — top learners by T-Coins and by courses completed.
 */
import React, { useEffect, useState } from "react";
import { Trophy, Coins, GraduationCap, Loader2, Medal, Flame } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function LeaderboardPage() {
  const [tab, setTab] = useState<"coins" | "completed" | "week">("coins");
  const [topCoins, setTopCoins] = useState<{ name: string; coins: number }[]>([]);
  const [topLearners, setTopLearners] = useState<{ name: string; completed: number }[]>([]);
  const [topWeekly, setTopWeekly] = useState<{ name: string; earned: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      try {
        const res = await fetch("/api/leaderboard", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
        const data = await res.json();
        if (res.ok) { setTopCoins(data.topCoins || []); setTopLearners(data.topLearners || []); setTopWeekly(data.topWeekly || []); }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const rows = tab === "coins" ? topCoins : tab === "completed" ? topLearners : topWeekly;
  const medal = (i: number) => i === 0 ? "#f0b429" : i === 1 ? "#9ca3af" : i === 2 ? "#cd7f32" : "transparent";

  return (
    <div style={{ maxWidth: "820px", margin: "0 auto", padding: "2rem" }}>
      <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <Trophy size={26} color="var(--accent-gold)" /> Leaderboard
      </h1>
      <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", marginBottom: "1.5rem" }}>See who&apos;s leading the community. Earn coins and finish courses to climb.</p>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <button onClick={() => setTab("coins")} className={tab === "coins" ? "btn-primary btn-sm" : "btn-outline btn-sm"} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}><Coins size={15} /> Most T-Coins</button>
        <button onClick={() => setTab("week")} className={tab === "week" ? "btn-primary btn-sm" : "btn-outline btn-sm"} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}><Flame size={15} /> This Week</button>
        <button onClick={() => setTab("completed")} className={tab === "completed" ? "btn-primary btn-sm" : "btn-outline btn-sm"} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}><GraduationCap size={15} /> Most Completed</button>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "3rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={28} /></div>
      ) : rows.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "14px", border: "1px solid var(--primary-border)" }}>
          No rankings yet. Be the first to climb!
        </div>
      ) : (
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", overflow: "hidden" }}>
          {rows.map((r: any, i: number) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.9rem 1.25rem", borderBottom: "1px solid var(--primary-border)", background: i < 3 ? "rgba(240,180,41,0.05)" : "transparent" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "0.85rem", color: i < 3 ? "#000" : "var(--text-muted)", background: i < 3 ? medal(i) : "rgba(0,0,0,0.05)", flexShrink: 0 }}>
                {i < 3 ? <Medal size={16} /> : i + 1}
              </div>
              <div style={{ flex: 1, fontWeight: 600, color: "var(--text-main)" }}>{r.name}</div>
              <div style={{ fontWeight: 800, color: tab === "completed" ? "var(--accent-green)" : "var(--accent-gold)" }}>
                {tab === "coins" ? `${r.coins.toLocaleString()} T` : tab === "week" ? `+${r.earned} T` : `${r.completed} ✓`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
