"use client";

/**
 * Afterschool discovery — browse independent instructor-run schools, request to
 * join, or open your own. Each afterschool is its own customizable mini-LMS.
 */
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Plus, Users, Search, Loader2, ArrowRight, X, Check, Clock, ShieldCheck, Sparkles, Folder } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { AFTERSCHOOL_CATEGORIES, slugify, type Afterschool } from "@/lib/afterschool";

export default function AfterschoolDiscovery() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [schools, setSchools] = useState<Afterschool[]>([]);
  const [mine, setMine] = useState<Afterschool | null>(null);
  const [memberships, setMemberships] = useState<Record<string, string>>({}); // afterschool_id -> status
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [showApply, setShowApply] = useState(false);
  const [form, setForm] = useState({ name: "", tagline: "", category: AFTERSCHOOL_CATEGORIES[0], about: "" });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); };

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);

    const { data: approved } = await supabase
      .from("afterschools")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    setSchools((approved as Afterschool[]) || []);

    if (user) {
      const [{ data: own }, { data: mems }] = await Promise.all([
        supabase.from("afterschools").select("*").eq("owner_id", user.id).maybeSingle(),
        supabase.from("afterschool_members").select("afterschool_id, status").eq("student_id", user.id),
      ]);
      setMine((own as Afterschool) || null);
      const map: Record<string, string> = {};
      (mems || []).forEach((m: any) => { map[m.afterschool_id] = m.status; });
      setMemberships(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);

  const requestJoin = async (a: Afterschool) => {
    if (!userId) { router.push(`/login?redirect=${encodeURIComponent("/afterschool")}`); return; }
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/afterschool/join", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ afterschoolId: a.id }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setMemberships((m) => ({ ...m, [a.id]: data.status }));
      showToast(data.status === "approved" ? "You're already enrolled!" : `Request sent to ${a.name}. You'll be notified when approved.`);
    } else {
      showToast(data.error || "Could not send request.");
    }
  };

  const createAfterschool = async () => {
    if (!userId) { router.push(`/login?redirect=${encodeURIComponent("/afterschool")}`); return; }
    if (!form.name.trim()) { showToast("Give your afterschool a name."); return; }
    setBusy(true);
    const { error } = await supabase.from("afterschools").insert({
      owner_id: userId,
      name: form.name.trim(),
      slug: slugify(form.name),
      tagline: form.tagline.trim() || null,
      category: form.category,
      about: form.about.trim() || null,
      status: "pending",
    });
    setBusy(false);
    if (error) { showToast(error.message); return; }
    setShowApply(false);
    showToast("Application submitted! An admin will review your afterschool shortly.");
    await load();
  };

  const filtered = schools.filter((s) => {
    const q = query.trim().toLowerCase();
    const matchesQ = !q || s.name.toLowerCase().includes(q) || (s.tagline || "").toLowerCase().includes(q);
    const matchesC = category === "All" || s.category === category;
    return matchesQ && matchesC;
  });

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy-800)" }}>
      <style>{`
        .as-card { transition: transform .3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow .3s ease, border-color .3s ease; animation: as-fadeUp .6s ease backwards; }
        .as-card:hover { transform: translateY(-8px); box-shadow: 0 20px 40px -15px rgba(0,0,0,0.5); border-color: var(--accent-electric); }
        .as-chip { transition: background .2s ease, color .2s ease, border-color .2s ease, transform .2s ease; }
        .as-chip:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
        @keyframes as-fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes as-pulse-glow { 0%, 100% { filter: blur(25px) opacity(0.8); transform: scale(1); } 50% { filter: blur(30px) opacity(1); transform: scale(1.05); } }

        /* Mobile overrides */
        @media (max-width: 640px) {
          .as-hero-search { flex-direction: column !important; }
          .as-hero-search > div { min-width: unset !important; }
          .as-hero-btn { width: 100% !important; justify-content: center !important; }
          .as-stat-pills { gap: 1rem !important; }
          .as-stat-pill { font-size: 0.82rem; }
          .as-grid { grid-template-columns: 1fr !important; }
          .as-instructor-banner { flex-direction: column !important; text-align: center !important; }
          .as-instructor-banner button { width: 100% !important; justify-content: center !important; }
          .as-chips { gap: 0.4rem !important; }
        }
        @media (max-width: 480px) {
          .as-hero-title { font-size: clamp(1.6rem, 9vw, 2.2rem) !important; }
          .as-hero-subtitle { font-size: 0.95rem !important; }
        }
      `}</style>
      {toast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", maxWidth: "360px" }}>{toast}</div>}

      {/* Hero */}
      <div style={{ position: "relative", overflow: "hidden", background: "linear-gradient(135deg, #0b0b12 0%, #1e1b4b 55%, #4338ca 100%)", color: "#fff", padding: "clamp(2rem, 6vw, 3.5rem) 1.5rem" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.16, backgroundImage: "radial-gradient(circle at 15% 20%, #fff 1px, transparent 1px), radial-gradient(circle at 75% 70%, #fff 1px, transparent 1px)", backgroundSize: "44px 44px, 64px 64px", pointerEvents: "none" }} />
        <div style={{ position: "absolute", top: "-120px", right: "-80px", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle, rgba(124,58,237,0.45), transparent 70%)", filter: "blur(25px)", pointerEvents: "none", animation: "as-pulse-glow 8s infinite ease-in-out" }} />
        <div style={{ position: "absolute", bottom: "-100px", left: "-100px", width: "300px", height: "300px", borderRadius: "50%", background: "radial-gradient(circle, rgba(79,70,229,0.35), transparent 70%)", filter: "blur(25px)", pointerEvents: "none", animation: "as-pulse-glow 10s infinite ease-in-out reverse" }} />
        <div style={{ position: "relative", maxWidth: "1100px", margin: "0 auto" }}>
          <Link href="/dashboard" style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem", textDecoration: "none" }}>← Back to dashboard</Link>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.18)", padding: "0.35rem 0.85rem", borderRadius: "999px", fontSize: "0.78rem", fontWeight: 700, marginTop: "1rem" }}>
            <Sparkles size={14} /> Independent schools, taught by real mentors
          </span>
          <h1 className="as-hero-title" style={{ fontSize: "clamp(2rem, 5.5vw, 3.4rem)", fontWeight: 900, margin: "1rem 0 0.6rem", letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            Find your mentor.<br />Learn your way.
          </h1>
          <p className="as-hero-subtitle" style={{ fontSize: "1.12rem", color: "rgba(255,255,255,0.72)", maxWidth: "600px", lineHeight: 1.6 }}>
            Afterschool is a home for instructor-run mini-schools. Join a school that fits you, or open your own and teach the world — fully customizable, completely yours.
          </p>

          {/* Search inside hero */}
          <div className="as-hero-search" style={{ display: "flex", gap: "0.75rem", marginTop: "1.75rem", flexWrap: "wrap", maxWidth: "640px" }}>
            <div style={{ position: "relative", flex: 1, minWidth: "240px" }}>
              <Search size={18} style={{ position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.55)" }} />
              <input placeholder="Search schools by name or focus..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: "100%", padding: "0.85rem 1rem 0.85rem 2.7rem", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "12px", color: "#fff", outline: "none", boxSizing: "border-box", fontSize: "0.95rem" }} />
            </div>
            {mine ? (
              <Link href="/afterschool/manage" className="btn-lg as-hero-btn" style={{ background: "#fff", color: "#4338ca", fontWeight: 800, borderRadius: "12px", padding: "0.85rem 1.4rem", display: "inline-flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}>
                <GraduationCap size={18} /> Manage your school
              </Link>
            ) : (
              <button className="btn-lg as-hero-btn" onClick={() => (userId ? setShowApply(true) : router.push(`/login?redirect=${encodeURIComponent("/afterschool")}`))} style={{ background: "#fff", color: "#4338ca", fontWeight: 800, borderRadius: "12px", padding: "0.85rem 1.4rem", display: "inline-flex", alignItems: "center", gap: "0.5rem", border: "none", cursor: "pointer" }}>
                <Plus size={18} /> Open your school
              </button>
            )}
          </div>

          {/* Stat pills */}
          <div className="as-stat-pills" style={{ display: "flex", gap: "1.75rem", marginTop: "2rem", flexWrap: "wrap" }}>
            {[
              { icon: <GraduationCap size={18} />, value: schools.length, label: schools.length === 1 ? "live school" : "live schools" },
              { icon: <Folder size={18} />, value: new Set(schools.map((s) => s.category).filter(Boolean)).size, label: "subjects" },
              { icon: <ShieldCheck size={18} />, value: "Verified", label: "admin-reviewed", raw: true },
            ].map((st, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <span style={{ color: "rgba(255,255,255,0.85)" }}>{st.icon}</span>
                <span>
                  <strong style={{ fontSize: "1.15rem", fontWeight: 900 }}>{st.value}</strong>
                  <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.82rem", marginLeft: "0.35rem" }}>{st.label}</span>
                </span>
              </div>
            ))}
          </div>

          {mine && mine.status !== "approved" && (
            <div style={{ marginTop: "1.25rem", display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.1)", padding: "0.5rem 0.9rem", borderRadius: "999px", fontSize: "0.85rem" }}>
              <Clock size={15} /> Your school &ldquo;{mine.name}&rdquo; is {mine.status === "pending" ? "awaiting admin approval" : mine.status}.
            </div>
          )}
        </div>
      </div>

      {/* Browse */}
      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "2rem 1.5rem 3rem" }}>
        {/* Category chips */}
        <div className="as-chips" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.75rem" }}>
          {["All", ...AFTERSCHOOL_CATEGORIES].map((c) => {
            const activeChip = category === c;
            return (
              <button key={c} className="as-chip" onClick={() => setCategory(c)} style={{ padding: "0.5rem 1rem", borderRadius: "999px", fontSize: "0.84rem", fontWeight: 700, cursor: "pointer", border: `1px solid ${activeChip ? "var(--accent-electric)" : "var(--primary-border)"}`, background: activeChip ? "var(--accent-electric)" : "var(--primary-card)", color: activeChip ? "#fff" : "var(--text-secondary)" }}>
                {c}
              </button>
            );
          })}
        </div>

        <h2 style={{ fontSize: "1.4rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.25rem" }}>
          {category === "All" ? "Explore schools" : category}
          <span style={{ color: "var(--text-muted)", fontWeight: 500, fontSize: "1rem", marginLeft: "0.5rem" }}>({filtered.length})</span>
        </h2>

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={30} /></div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "clamp(2rem, 5vw, 3.5rem) clamp(1rem, 4vw, 2rem)", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "18px", border: "1px dashed var(--primary-border)" }}>
            <GraduationCap size={44} style={{ opacity: 0.35, marginBottom: "0.75rem" }} />
            <h3 style={{ color: "var(--text-main)", fontWeight: 800, fontSize: "1.1rem", marginBottom: "0.35rem" }}>{query || category !== "All" ? "No schools match your search" : "No schools yet"}</h3>
            <p style={{ marginBottom: "1.25rem" }}>{query || category !== "All" ? "Try a different keyword or category." : "Be the first to open an afterschool and start teaching."}</p>
            {!mine && (
              <button className="btn-primary" onClick={() => (userId ? setShowApply(true) : router.push(`/login?redirect=${encodeURIComponent("/afterschool")}`))} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}><Plus size={16} /> Open your school</button>
            )}
          </div>
        ) : (
          <div className="as-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.5rem" }}>
            {filtered.map((s, i) => {
              const mem = memberships[s.id];
              const theme = s.theme_color || "#4f46e5";
              return (
                <div key={s.id} className="as-card" style={{ animationDelay: `${i * 0.08}s`, background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "18px", overflow: "hidden", display: "flex", flexDirection: "column" }}>
                  <div style={{ height: "108px", position: "relative", background: s.banner_url ? `center/cover no-repeat url(${s.banner_url})` : `linear-gradient(135deg, ${theme}, ${theme}99)` }}>
                    {s.owner_id === userId && <span style={{ position: "absolute", top: "0.7rem", right: "0.7rem", background: "rgba(0,0,0,0.45)", color: "#fff", fontSize: "0.7rem", fontWeight: 700, padding: "0.25rem 0.6rem", borderRadius: "999px", backdropFilter: "blur(4px)" }}>Your school</span>}
                    {mem === "approved" && s.owner_id !== userId && <span style={{ position: "absolute", top: "0.7rem", right: "0.7rem", background: "rgba(16,185,129,0.92)", color: "#fff", fontSize: "0.7rem", fontWeight: 700, padding: "0.25rem 0.6rem", borderRadius: "999px", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}><Check size={11} /> Enrolled</span>}
                  </div>
                  <div style={{ padding: "0 1.2rem 1.2rem", display: "flex", flexDirection: "column", gap: "0.55rem", flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "0.6rem", marginTop: "-1.9rem" }}>
                      <div style={{ width: "56px", height: "56px", borderRadius: "14px", background: s.logo_url ? `center/cover no-repeat url(${s.logo_url})` : theme, border: "3px solid var(--primary-card)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "1.4rem", flexShrink: 0, boxShadow: "0 6px 16px -6px rgba(0,0,0,0.4)" }}>
                        {!s.logo_url && s.name.charAt(0).toUpperCase()}
                      </div>
                    </div>
                    {s.category && <span style={{ alignSelf: "flex-start", background: `${theme}1a`, color: theme, fontSize: "0.72rem", fontWeight: 800, padding: "0.25rem 0.65rem", borderRadius: "999px", marginTop: "0.3rem" }}>{s.category}</span>}
                    <h3 style={{ fontWeight: 800, color: "var(--text-main)", fontSize: "1.15rem", lineHeight: 1.25 }}>{s.name}</h3>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", flex: 1, lineHeight: 1.5 }}>{s.tagline || "An independent afterschool."}</p>
                    <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.6rem" }}>
                      <Link href={`/afterschool/${s.slug}`} className="btn-outline btn-sm" style={{ flex: 1, justifyContent: "center", textAlign: "center", textDecoration: "none" }}>View</Link>
                      {s.owner_id === userId ? (
                        <Link href="/afterschool/manage" className="btn-primary btn-sm" style={{ flex: 1, justifyContent: "center", textAlign: "center", textDecoration: "none" }}>Manage</Link>
                      ) : mem === "approved" ? (
                        <Link href={`/afterschool/${s.slug}`} className="btn-primary btn-sm" style={{ flex: 1, justifyContent: "center", textAlign: "center", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>Enter <ArrowRight size={14} /></Link>
                      ) : mem === "pending" ? (
                        <button className="btn-outline btn-sm" disabled style={{ flex: 1, justifyContent: "center", opacity: 0.7 }}>Pending</button>
                      ) : (
                        <button className="btn-primary btn-sm" onClick={() => requestJoin(s)} style={{ flex: 1, justifyContent: "center" }}>Join</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Become an instructor banner */}
        {!mine && !loading && (
          <div className="as-instructor-banner" style={{ marginTop: "2.5rem", position: "relative", overflow: "hidden", borderRadius: "20px", padding: "2.25rem", background: "linear-gradient(120deg, var(--primary-card), var(--primary-card))", border: "1px solid var(--primary-border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1.5rem", flexWrap: "wrap" }}>
            <div style={{ maxWidth: "560px" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", color: "var(--accent-electric)", fontWeight: 800, fontSize: "0.82rem", letterSpacing: "0.04em" }}><Sparkles size={15} /> FOR INSTRUCTORS</span>
              <h3 style={{ fontSize: "1.5rem", fontWeight: 900, color: "var(--text-main)", margin: "0.5rem 0" }}>Open your own school in minutes</h3>
              <p style={{ color: "var(--text-muted)", lineHeight: 1.6 }}>Customize your branding, post classes and live sessions, set assignments, approve your own learners, and grow your community — all under your name.</p>
            </div>
            <button className="btn-primary btn-lg" onClick={() => (userId ? setShowApply(true) : router.push(`/login?redirect=${encodeURIComponent("/afterschool")}`))} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", whiteSpace: "nowrap" }}><Plus size={18} /> Get started</button>
          </div>
        )}
      </div>

      {/* Apply modal */}
      {showApply && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(6px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowApply(false)}>
          <div style={{ background: "var(--primary-card)", borderRadius: "16px", padding: "clamp(1.25rem, 5vw, 2rem)", maxWidth: "560px", width: "100%", maxHeight: "90vh", overflowY: "auto", border: "1px solid var(--primary-border)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 style={{ fontSize: "1.3rem", fontWeight: 900, color: "var(--text-main)" }}>Open your Afterschool</h2>
              <button onClick={() => setShowApply(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.4rem" }}><ShieldCheck size={15} /> An admin reviews every afterschool before it goes live.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem", fontSize: "0.9rem" }}>School name</label>
                <input className="form-input" placeholder="e.g. Mandla's Maths Academy" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem", fontSize: "0.9rem" }}>Tagline</label>
                <input className="form-input" placeholder="One line about what you teach" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem", fontSize: "0.9rem" }}>Category</label>
                <select className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {AFTERSCHOOL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.4rem", fontSize: "0.9rem" }}>About your school</label>
                <textarea rows={4} placeholder="Tell learners what they'll get, your experience, your approach..." value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} style={{ width: "100%", padding: "0.75rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", boxSizing: "border-box" }} />
              </div>
              <button className="btn-primary" disabled={busy} onClick={createAfterschool} style={{ justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                {busy ? "Submitting..." : <>Submit application <ArrowRight size={16} /></>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
