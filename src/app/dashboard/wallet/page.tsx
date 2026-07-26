"use client";

/**
 * T-Coin Wallet — balance, daily claim (streak), referral program, transfers,
 * and the transaction history. The platform is 100% free; coins unlock courses.
 */
import React, { useEffect, useState, useCallback } from "react";
import { Gift, Users, Send, Copy, Flame, Loader2, ArrowDownLeft, ArrowUpRight, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface Tx { id: string; amount: number; type: string; description: string | null; created_at: string; }

function TCoin({ size = 40 }: { size?: number }) {
  return (
    <span style={{
      width: size, height: size, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center",
      background: "radial-gradient(circle at 30% 30%, #ffe27a, #f0b429 55%, #c8881f)",
      color: "#5b3d04", fontWeight: 900, fontSize: size * 0.5, boxShadow: "inset 0 -2px 4px rgba(0,0,0,0.25), 0 2px 6px rgba(0,0,0,0.15)",
      border: "2px solid #ffd24d", flexShrink: 0, fontFamily: "Inter, sans-serif",
    }}>T</span>
  );
}

export default function WalletPage() {
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastClaim, setLastClaim] = useState<string | null>(null);
  const [refCode, setRefCode] = useState("");
  const [txs, setTxs] = useState<Tx[]>([]);
  const [referredFriends, setReferredFriends] = useState<any[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [transferCode, setTransferCode] = useState("");
  const [transferAmount, setTransferAmount] = useState("");

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: me }, { data: ledger }, { data: refs }] = await Promise.all([
        supabase.from("students").select("t_coins, daily_streak, last_daily_claim, referral_code").eq("id", user.id).maybeSingle(),
        supabase.from("coin_transactions").select("id, amount, type, description, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
        supabase.from("referrals").select("id, reward_amount, created_at, student:referred_user_id(full_name)").eq("referrer_id", user.id).order("created_at", { ascending: false }).catch(() => ({ data: [] }))
      ]);
      if (me) {
        setBalance((me as any).t_coins ?? 0);
        setStreak((me as any).daily_streak ?? 0);
        setLastClaim((me as any).last_daily_claim ?? null);
        setRefCode((me as any).referral_code ?? "");
      }
      setTxs((ledger as Tx[]) || []);
      if (refs) setReferredFriends(refs);
    } catch (error) {
      console.error("Error loading wallet:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);

  const authedPost = async (url: string, body?: any) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { res, data: await res.json() };
  };

  const claimDaily = async () => {
    setBusy("daily");
    const { res, data } = await authedPost("/api/coins/claim-daily");
    setBusy(null);
    if (res.ok && data.success) {
      showToast(`+${data.reward} T-Coins! ${data.note} (Streak: ${data.streak} 🔥)`);
      await load();
    } else {
      showToast(data.error || "Could not claim today.");
    }
  };

  const transfer = async () => {
    setBusy("transfer");
    const { res, data } = await authedPost("/api/coins/transfer", { code: transferCode, amount: Number(transferAmount) });
    setBusy(null);
    if (res.ok && data.success) {
      showToast(`Sent ${data.amount} T-Coins to ${data.recipient}!`);
      setTransferCode(""); setTransferAmount("");
      await load();
    } else {
      showToast(data.error || "Transfer failed.");
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const claimedToday = lastClaim === today;
  const referralLink = typeof window !== "undefined" ? `${window.location.origin}/register?ref=${refCode}` : "";

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => showToast(`${label} copied!`)).catch(() => showToast("Copy failed"));
  };

  const txIcon = (t: Tx) => t.amount >= 0
    ? <ArrowDownLeft size={16} style={{ color: "var(--accent-green)" }} />
    : <ArrowUpRight size={16} style={{ color: "var(--accent-red)" }} />;

  if (loading) {
    return <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={32} /></div>;
  }

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "2rem" }}>
      {toast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", maxWidth: "340px" }}>{toast}</div>}

      <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem" }}>
        <TCoin size={32} /> T-Coin Wallet
      </h1>
      <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", marginBottom: "1.5rem" }}>Earn coins, unlock courses, climb the ranks. No money — ever.</p>

      {/* Balance hero */}
      <div style={{ background: "linear-gradient(135deg, #0b0b0f, #1a1a2e)", borderRadius: "18px", padding: "2rem", color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1.5rem", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
          <TCoin size={64} />
          <div>
            <div style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Your balance</div>
            <div style={{ fontSize: "2.6rem", fontWeight: 900, lineHeight: 1 }}>{balance.toLocaleString()}</div>
            <div style={{ fontSize: "0.85rem", color: "var(--accent-gold)", fontWeight: 700 }}>T-Coins</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.08)", padding: "0.6rem 1rem", borderRadius: "999px" }}>
          <Flame size={18} color="var(--accent-orange)" /> <span style={{ fontWeight: 800 }}>{streak}</span> day streak
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem", marginBottom: "1.5rem" }}>
        {/* Daily claim */}
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", padding: "1.5rem" }}>
          <h3 style={{ fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}><Gift size={18} color="var(--accent-electric)" /> Daily Bonus</h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginBottom: "1rem" }}>Claim +10 T-Coins every day. Hit a 7-day streak for a +40 bonus!</p>
          <button className="btn-primary" disabled={busy === "daily" || claimedToday} onClick={claimDaily} style={{ width: "100%", justifyContent: "center" }}>
            {claimedToday ? "✓ Claimed today — back tomorrow" : busy === "daily" ? "Claiming..." : "Claim Daily Bonus"}
          </button>
        </div>

        {/* Referral */}
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", padding: "1.5rem" }}>
          <h3 style={{ fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}><Users size={18} color="var(--accent-purple)" /> Invite & Earn</h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginBottom: "0.75rem" }}>Get <strong>+500 T-Coins</strong> for every friend who joins with your code.</p>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem" }}>
            <input readOnly value={refCode} style={{ flex: 1, padding: "0.6rem 0.9rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontWeight: 800, letterSpacing: "0.1em" }} />
            <button className="btn-outline btn-sm" onClick={() => copy(refCode, "Code")}><Copy size={14} /></button>
          </div>
          <button className="btn-outline btn-sm" style={{ width: "100%", justifyContent: "center", marginBottom: "1rem" }} onClick={() => copy(referralLink, "Invite link")}>Copy invite link</button>
          
          <div style={{ background: "var(--primary-dark)", borderRadius: "8px", padding: "1rem" }}>
            <h4 style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem" }}>Your Referrals ({referredFriends.length})</h4>
            {referredFriends.length === 0 ? (
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: 0 }}>No friends referred yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "120px", overflowY: "auto" }}>
                {referredFriends.map((rf, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.85rem", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: "0.25rem" }}>
                    <span style={{ color: "var(--text-secondary)" }}>{rf.student?.full_name || "A friend"}</span>
                    <span style={{ color: "var(--accent-gold)", fontWeight: 600 }}>+{rf.reward_amount}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Transfer */}
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", padding: "1.5rem" }}>
          <h3 style={{ fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}><Send size={18} color="var(--accent-green)" /> Send Coins</h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginBottom: "0.75rem" }}>Gift T-Coins to a friend using their code.</p>
          <input placeholder="Recipient code (e.g. A1B2C3D4)" value={transferCode} onChange={(e) => setTransferCode(e.target.value)} style={{ width: "100%", padding: "0.6rem 0.9rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", marginBottom: "0.5rem", boxSizing: "border-box" }} />
          <input type="number" placeholder="Amount" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} style={{ width: "100%", padding: "0.6rem 0.9rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", marginBottom: "0.75rem", boxSizing: "border-box" }} />
          <button className="btn-primary btn-sm" disabled={busy === "transfer"} onClick={transfer} style={{ width: "100%", justifyContent: "center" }}>{busy === "transfer" ? "Sending..." : "Send T-Coins"}</button>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)" }}>Transaction History</h2>
        <Link href="/dashboard/leaderboard" className="btn-outline btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}><Trophy size={14} /> Leaderboard</Link>
      </div>
      <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", overflow: "hidden" }}>
        {txs.length === 0 ? (
          <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}><Sparkles size={28} style={{ opacity: 0.4, marginBottom: "0.5rem" }} /><p>No transactions yet. Claim your daily bonus to get started!</p></div>
        ) : txs.map((t) => (
          <div key={t.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.85rem 1.25rem", borderBottom: "1px solid var(--primary-border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              {txIcon(t)}
              <div>
                <div style={{ fontSize: "0.9rem", color: "var(--text-main)", fontWeight: 600 }}>{t.description || t.type}</div>
                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{new Date(t.created_at).toLocaleString()}</div>
              </div>
            </div>
            <div style={{ fontWeight: 800, color: t.amount >= 0 ? "var(--accent-green)" : "var(--accent-red)" }}>{t.amount >= 0 ? "+" : ""}{t.amount}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
