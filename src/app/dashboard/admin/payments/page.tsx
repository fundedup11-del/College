"use client";

import React, { useState, useEffect } from "react";
import { Briefcase, Settings, Plus, X, Check, Edit2, Tag, RefreshCw, DollarSign } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface PromoCode {
  id: string;
  code: string;
  discount: number;
  expiry: string;
  maxUses: number;
  uses: number;
  active: boolean;
}

interface PricingTier {
  id: string;
  title: string;
  price: string;
  active: boolean;
  editing: boolean;
  editPrice: string;
  editTitle: string;
}

interface Bundle {
  id: string;
  name: string;
  price: string;
}

const INITIAL_TIERS: PricingTier[] = [
  { id: "1", title: "Monthly Subscription", price: "R499/month", active: true, editing: false, editPrice: "R499/month", editTitle: "Monthly Subscription" },
  { id: "2", title: "Single Level Access", price: "R1,500", active: true, editing: false, editPrice: "R1,500", editTitle: "Single Level Access" },
  { id: "3", title: "Full AI Program", price: "R12,000", active: true, editing: false, editPrice: "R12,000", editTitle: "Full AI Program" },
  { id: "4", title: "Premium Mentorship", price: "R5,000/month", active: false, editing: false, editPrice: "R5,000/month", editTitle: "Premium Mentorship" },
];

interface Subscriber {
  name: string;
  email: string;
  plan: string;
  status: string;
}

interface Transaction {
  id: string;
  student: string;
  amount: string;
  plan: string;
  status: string;
  date: string;
  method: string;
}

interface RevenueStats {
  total: string;
  active: number;
  pending: number;
}


export default function AdminPaymentsPage() {
  const [activeTab, setActiveTab] = useState("Revenue");
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [tiers, setTiers] = useState<PricingTier[]>(INITIAL_TIERS);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [subStats, setSubStats] = useState({ active: 0, free: 0, total: 0 });
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [bundleName, setBundleName] = useState("");
  const [bundlePrice, setBundlePrice] = useState("");
  const [promoForm, setPromoForm] = useState({ code: "", discount: 20, expiry: "", maxUses: 100 });
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txLoading, setTxLoading] = useState(true);
  const [revenueStats, setRevenueStats] = useState<RevenueStats>({ total: "R0", active: 0, pending: 0 });

  useEffect(() => {
    async function fetchPayments() {
      setTxLoading(true);
      const { data } = await supabase.from('payments').select('*').order('created_at', { ascending: false });
      if (data) {
        setTransactions(data.map((p: any) => ({
          id: p.id,
          student: p.metadata?.name || p.user_id || 'Student',
          amount: `R${(p.amount || 0).toLocaleString()}`,
          plan: p.plan || 'Unknown',
          status: p.status || 'pending',
          date: new Date(p.created_at).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' }),
          method: p.provider || 'Unknown',
        })));
        const completed = data.filter((p: any) => p.status === 'completed');
        const totalRev = completed.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
        setRevenueStats({
          total: `R${totalRev.toLocaleString()}`,
          active: completed.length,
          pending: data.filter((p: any) => p.status === 'pending').length,
        });
      }
      setTxLoading(false);
    }
    fetchPayments();
  }, []);

  useEffect(() => {
    async function fetchSubscribers() {
      // Admins can read all students via the staff RLS policy.
      const { data } = await supabase
        .from("students")
        .select("email, full_name, first_name, last_name, plan, status");
      if (!data) return;
      const paid = data.filter((s: any) => s.plan && s.plan !== "free");
      setSubscribers(
        paid.map((s: any) => ({
          name: s.full_name || `${s.first_name || ""} ${s.last_name || ""}`.trim() || s.email?.split("@")[0] || "Student",
          email: s.email || "",
          plan: s.plan || "—",
          status: (s.status === "suspended" || s.status === "inactive") ? "Paused" : "Active",
        }))
      );
      setSubStats({
        active: paid.length,
        free: data.length - paid.length,
        total: data.length,
      });
    }
    fetchSubscribers();
  }, []);

  useEffect(() => {
    async function fetchConfig() {
      const [tiersRes, promoRes, bundleRes] = await Promise.all([
        supabase.from("pricing_tiers").select("*").order("tier_order"),
        supabase.from("promo_codes").select("*").order("created_at", { ascending: false }),
        supabase.from("bundles").select("*").order("created_at", { ascending: false }),
      ]);
      if (tiersRes.data && tiersRes.data.length > 0) {
        setTiers(tiersRes.data.map((t: any) => ({
          id: t.id, title: t.title, price: t.price, active: t.active,
          editing: false, editPrice: t.price, editTitle: t.title,
        })));
      }
      if (promoRes.data) {
        setPromoCodes(promoRes.data.map((p: any) => ({
          id: p.id, code: p.code, discount: p.discount, expiry: p.expiry || "Ongoing",
          maxUses: p.max_uses || 0, uses: p.uses || 0, active: p.active,
        })));
      }
      if (bundleRes.data) {
        setBundles(bundleRes.data.map((b: any) => ({ id: b.id, name: b.name, price: b.price })));
      }
    }
    fetchConfig();
  }, []);

  const handleCancelSubscription = async (email: string) => {
    const { error } = await supabase.from('students').update({ plan: 'free' }).eq('email', email);
    if (error) { showToast('Failed to downgrade: ' + error.message); return; }
    setSubscribers(prev => prev.filter(s => s.email !== email));
    setSubStats(s => ({ ...s, active: Math.max(0, s.active - 1), free: s.free + 1 }));
    showToast('Subscriber downgraded to the free plan.');
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleCreatePromo = async () => {
    if (!promoForm.code.trim()) return;
    const code = promoForm.code.toUpperCase().trim();
    const { data, error } = await supabase.from("promo_codes").insert({
      code, discount: promoForm.discount, expiry: promoForm.expiry || "Ongoing",
      max_uses: promoForm.maxUses, uses: 0, active: true,
    }).select().single();
    if (error) { showToast("Failed to create promo: " + error.message); return; }
    setPromoCodes(prev => [{ id: data.id, code: data.code, discount: data.discount, expiry: data.expiry || "Ongoing", maxUses: data.max_uses || 0, uses: data.uses || 0, active: data.active }, ...prev]);
    setShowPromoModal(false);
    setPromoForm({ code: "", discount: 20, expiry: "", maxUses: 100 });
    showToast(`Promo code "${code}" created successfully!`);
  };

  const togglePromo = async (id: string) => {
    const promo = promoCodes.find(p => p.id === id);
    if (!promo) return;
    const { error } = await supabase.from("promo_codes").update({ active: !promo.active }).eq("id", id);
    if (error) { showToast("Failed: " + error.message); return; }
    setPromoCodes(prev => prev.map(p => p.id === id ? { ...p, active: !p.active } : p));
    showToast(`${promo.active ? "Deactivated" : "Activated"}: ${promo.code}`);
  };

  const deletePromo = async (id: string) => {
    const promo = promoCodes.find(p => p.id === id);
    const { error } = await supabase.from("promo_codes").delete().eq("id", id);
    if (error) { showToast("Failed: " + error.message); return; }
    setPromoCodes(prev => prev.filter(x => x.id !== id));
    if (promo) showToast(`Deleted promo code: ${promo.code}`);
  };

  const saveBundle = async () => {
    if (!bundleName.trim() || !bundlePrice.trim()) { showToast("Please enter both bundle name and price."); return; }
    const { data, error } = await supabase.from("bundles").insert({ name: bundleName, price: `R${bundlePrice}` }).select().single();
    if (error) { showToast("Failed: " + error.message); return; }
    setBundles(prev => [{ id: data.id, name: data.name, price: data.price }, ...prev]);
    setBundleName(""); setBundlePrice("");
    showToast("Bundle saved successfully!");
  };

  const deleteBundle = async (id: string) => {
    const { error } = await supabase.from("bundles").delete().eq("id", id);
    if (error) { showToast("Failed: " + error.message); return; }
    setBundles(prev => prev.filter(x => x.id !== id));
    showToast("Bundle removed.");
  };

  const startEditTier = (id: string) => setTiers(prev => prev.map(t => t.id === id ? { ...t, editing: true } : t));
  const saveTier = async (id: string) => {
    const t = tiers.find(x => x.id === id);
    if (!t) return;
    const { error } = await supabase.from("pricing_tiers").update({ title: t.editTitle, price: t.editPrice }).eq("id", id);
    if (error) { showToast("Failed: " + error.message); return; }
    setTiers(prev => prev.map(x => x.id === id ? { ...x, editing: false, price: x.editPrice, title: x.editTitle } : x));
    showToast("Pricing tier updated!");
  };
  const cancelEditTier = (id: string) => setTiers(prev => prev.map(t => t.id === id ? { ...t, editing: false, editPrice: t.price, editTitle: t.title } : t));

  const inp: React.CSSProperties = {
    width: "100%", padding: "0.7rem 0.9rem",
    background: "var(--primary-dark)", border: "1px solid var(--primary-border)",
    borderRadius: "8px", color: "var(--text-main)", fontSize: "0.9rem",
    outline: "none", boxSizing: "border-box",
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {toast && (
        <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "340px" }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Briefcase size={26} color="var(--accent-gold)" /> Payments & Revenue
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", fontSize: "0.9rem" }}>Manage pricing, subscriptions, and track student payments.</p>
        </div>
        <button className="btn-primary" onClick={() => showToast("Payment gateway: configure your PeachPayments credentials (PEACH_ENTITY_ID, PEACH_SECRET) in your environment variables.")} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Settings size={16} /> Gateway Settings
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0.25rem", marginBottom: "2rem", borderBottom: "1px solid var(--primary-border)", overflowX: "auto" }}>
        {["Revenue", "Pricing & Bundles", "Discounts", "Subscriptions"].map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{ padding: "0.6rem 1.1rem", background: activeTab === t ? "var(--accent-electric-dim)" : "transparent", color: activeTab === t ? "var(--accent-electric)" : "var(--text-muted)", border: "none", borderRadius: "8px 8px 0 0", fontWeight: 700, cursor: "pointer", fontSize: "0.88rem", whiteSpace: "nowrap", borderBottom: activeTab === t ? "2px solid var(--accent-electric)" : "2px solid transparent", transition: "all 0.2s" }}>
            {t}
          </button>
        ))}
      </div>

      {/* Revenue Tab */}
      {activeTab === "Revenue" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "2.5rem" }}>
            {[
              { label: "Total Revenue (all time)", value: revenueStats.total, trend: "from completed payments", color: "var(--accent-electric)", icon: <DollarSign size={20} />, positive: true },
              { label: "Completed Payments", value: revenueStats.active.toString(), trend: "successfully processed", color: "var(--accent-green)", icon: <RefreshCw size={20} />, positive: true },
              { label: "Pending Payments", value: revenueStats.pending.toString(), trend: "awaiting confirmation", color: "var(--accent-gold)", icon: <Briefcase size={20} />, positive: true },
              { label: "Total Transactions", value: transactions.length.toString(), trend: "in database", color: "var(--accent-purple)", icon: <DollarSign size={20} />, positive: true },
            ].map((s, i) => (
              <div key={i} style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "1.5rem", border: "1px solid var(--primary-border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600 }}>{s.label}</div>
                  <div style={{ color: s.color, opacity: 0.7 }}>{s.icon}</div>
                </div>
                <div style={{ fontSize: "1.9rem", fontWeight: 900, color: s.color, marginBottom: "0.25rem" }}>{s.value}</div>
                <div style={{ color: "var(--accent-green)", fontSize: "0.78rem", fontWeight: 700 }}>{s.trend}</div>
              </div>
            ))}
          </div>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Recent Transactions</h2>
          <div style={{ background: "var(--primary-card)", borderRadius: "10px", overflowX: "auto", border: "1px solid var(--primary-border)" }}>
            {txLoading ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}>Loading transactions…</div>
            ) : transactions.length === 0 ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}>No payment records found in the database.</div>
            ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: "580px" }}>
              <thead>
                <tr style={{ background: "rgba(0,0,0,0.03)", color: "var(--text-muted)", fontSize: "0.76rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  {["ID", "Student", "Plan", "Amount", "Date", "Method", "Status"].map(h => <th key={h} style={{ padding: "0.9rem 1.25rem" }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx, i) => (
                  <tr key={i} style={{ borderTop: "1px solid var(--primary-border)", fontSize: "0.9rem" }}>
                    <td style={{ padding: "0.9rem 1.25rem", fontFamily: "monospace", color: "var(--accent-electric)", fontWeight: 600, maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tx.id.substring(0, 12)}…</td>
                    <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-main)", fontWeight: 500 }}>{tx.student}</td>
                    <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-secondary)" }}>{tx.plan}</td>
                    <td style={{ padding: "0.9rem 1.25rem", fontWeight: 700, color: "var(--text-main)" }}>{tx.amount}</td>
                    <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-muted)", fontSize: "0.85rem" }}>{tx.date}</td>
                    <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-muted)", fontSize: "0.85rem" }}>{tx.method}</td>
                    <td style={{ padding: "0.9rem 1.25rem" }}>
                      <span className={`badge ${tx.status === "completed" ? "badge-green" : tx.status === "cancelled" ? "badge-outline" : "badge-gold"}`}>{tx.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>
      )}

      {/* Pricing & Bundles Tab */}
      {activeTab === "Pricing & Bundles" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "2rem" }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Pricing Tiers</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {tiers.map(t => (
                <div key={t.id} style={{ background: "var(--primary-card)", padding: "1.1rem 1.25rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
                  {t.editing ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      <input value={t.editTitle} onChange={e => setTiers(p => p.map(x => x.id === t.id ? { ...x, editTitle: e.target.value } : x))} style={{ ...inp, fontSize: "0.88rem" }} placeholder="Tier name" />
                      <input value={t.editPrice} onChange={e => setTiers(p => p.map(x => x.id === t.id ? { ...x, editPrice: e.target.value } : x))} style={{ ...inp, fontSize: "0.88rem" }} placeholder="Price (e.g. R1,500)" />
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button className="btn-primary btn-sm" onClick={() => saveTier(t.id)} style={{ flex: 1, justifyContent: "center", display: "flex", alignItems: "center", gap: "0.35rem" }}><Check size={14} /> Save</button>
                        <button className="btn-outline btn-sm" onClick={() => cancelEditTier(t.id)} style={{ flex: 1, justifyContent: "center" }}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div>
                        <div style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.2rem" }}>{t.title}</div>
                        <div style={{ color: "var(--accent-electric)", fontWeight: 800, fontSize: "1rem" }}>{t.price}</div>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className={`badge ${t.active ? "badge-green" : "badge-outline"}`}>{t.active ? "Active" : "Inactive"}</span>
                        <button className="btn-ghost btn-sm" onClick={() => startEditTier(t.id)} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }} title="Edit tier">
                          <Edit2 size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Create Bundle</h2>
            <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "1.5rem", border: "1px solid var(--accent-electric)", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Bundle Name</label>
                <input value={bundleName} onChange={e => setBundleName(e.target.value)} placeholder="e.g. Masterclass Bundle" style={inp} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Price (ZAR — numbers only)</label>
                <input value={bundlePrice} onChange={e => setBundlePrice(e.target.value)} type="number" placeholder="e.g. 8000" style={inp} />
              </div>
              <button className="btn-primary" onClick={saveBundle} style={{ justifyContent: "center" }}>Save Bundle</button>
            </div>
            {bundles.length > 0 && (
              <div style={{ marginTop: "1.5rem" }}>
                <h3 style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Saved Bundles</h3>
                {bundles.map(b => (
                  <div key={b.id} style={{ background: "var(--primary-card)", padding: "1rem 1.25rem", borderRadius: "10px", border: "1px solid var(--primary-border)", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <div>
                      <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{b.name}</div>
                      <div style={{ color: "var(--accent-electric)", fontWeight: 800, fontSize: "0.95rem" }}>{b.price}</div>
                    </div>
                    <button className="btn-ghost btn-sm" onClick={() => deleteBundle(b.id)} title="Remove"><X size={14} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Discounts Tab */}
      {activeTab === "Discounts" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)" }}>Promo Codes</h2>
            <button className="btn-primary" onClick={() => setShowPromoModal(true)} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Plus size={16} /> Create Promo Code
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {promoCodes.map(p => (
              <div key={p.id} style={{ background: "var(--primary-card)", padding: "1.25rem", borderRadius: "12px", border: `1px solid ${p.active ? "var(--primary-border)" : "rgba(0,0,0,0.05)"}`, opacity: p.active ? 1 : 0.6, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", transition: "all 0.2s" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                  <div style={{ background: "var(--accent-electric-dim)", color: "var(--accent-electric)", padding: "0.6rem", borderRadius: "10px" }}><Tag size={18} /></div>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: "1.05rem", fontFamily: "monospace", color: "var(--text-main)", letterSpacing: "0.05em" }}>{p.code}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                      <strong style={{ color: "var(--accent-green)" }}>{p.discount}% OFF</strong> · Expires: {p.expiry} · {p.uses}/{p.maxUses} uses
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                  <span className={`badge ${p.active ? "badge-green" : "badge-outline"}`}>{p.active ? "Active" : "Inactive"}</span>
                  <button className="btn-outline btn-sm" onClick={() => togglePromo(p.id)}>{p.active ? "Deactivate" : "Activate"}</button>
                  <button className="btn-ghost btn-sm" onClick={() => deletePromo(p.id)} title="Delete"><X size={14} /></button>
                </div>
              </div>
            ))}
            {promoCodes.length === 0 && (
              <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
                No promo codes yet. Create one above.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subscriptions Tab */}
      {activeTab === "Subscriptions" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
            {[
              { label: "Active Subscriptions", value: subStats.active.toString(), color: "var(--accent-electric)" },
              { label: "Free / Unpaid Users", value: subStats.free.toString(), color: "var(--accent-gold)" },
              { label: "Total Users", value: subStats.total.toString(), color: "var(--accent-green)" },
            ].map((s, i) => (
              <div key={i} style={{ background: "var(--primary-card)", padding: "1.25rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.4rem", fontWeight: 600 }}>{s.label}</div>
                <div style={{ fontSize: "1.9rem", fontWeight: 900, color: s.color }}>{s.value}</div>
              </div>
            ))}
          </div>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Active Subscribers</h2>
          {subscribers.length === 0 ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
              No paid subscribers yet. Students who purchase a plan will appear here.
            </div>
          ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {subscribers.map((s, i) => (
              <div key={i} style={{ background: "var(--primary-card)", padding: "1.25rem 1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                  <div style={{ width: "42px", height: "42px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "1.1rem", flexShrink: 0 }}>{s.name.charAt(0).toUpperCase()}</div>
                  <div>
                    <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{s.name}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{s.email}</div>
                    <div style={{ fontSize: "0.82rem", color: "var(--accent-electric)", fontWeight: 600, marginTop: "0.1rem" }}>{s.plan}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                  <span className={`badge ${s.status === "Active" ? "badge-green" : "badge-gold"}`}>{s.status}</span>
                  <button className="btn-outline btn-sm" onClick={() => handleCancelSubscription(s.email)}>Downgrade</button>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Create Promo Modal */}
      {showPromoModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowPromoModal(false)}>
          <div style={{ background: "#fff", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "100%", boxShadow: "0 24px 48px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Create Promo Code</h2>
              <button onClick={() => setShowPromoModal(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Promo Code Name</label>
                <input value={promoForm.code} onChange={e => setPromoForm(p => ({ ...p, code: e.target.value }))} placeholder="e.g. WELCOME30" style={{ ...inp, fontFamily: "monospace", textTransform: "uppercase" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Discount %</label>
                  <input type="number" min={1} max={100} value={promoForm.discount} onChange={e => setPromoForm(p => ({ ...p, discount: Number(e.target.value) }))} style={inp} />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Max Uses</label>
                  <input type="number" min={1} value={promoForm.maxUses} onChange={e => setPromoForm(p => ({ ...p, maxUses: Number(e.target.value) }))} style={inp} />
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Expiry Date (leave blank = ongoing)</label>
                <input value={promoForm.expiry} onChange={e => setPromoForm(p => ({ ...p, expiry: e.target.value }))} placeholder="e.g. Dec 31, 2026" style={inp} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "1rem", marginTop: "1.75rem" }}>
              <button className="btn-outline" onClick={() => setShowPromoModal(false)} style={{ flex: 1, justifyContent: "center" }}>Cancel</button>
              <button className="btn-primary" onClick={handleCreatePromo} disabled={!promoForm.code.trim()} style={{ flex: 2, justifyContent: "center" }}>
                <Plus size={16} style={{ marginRight: "0.4rem" }} /> Create Promo Code
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
