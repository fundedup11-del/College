"use client";

/**
 * Admin review of afterschools — approve, reject, or suspend instructor schools.
 */
import React, { useEffect, useState, useCallback } from "react";
import { GraduationCap, Check, X, Loader2, Pause, Play, Mail, MapPin, Clock, User } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Afterschool } from "@/lib/afterschool";

interface OwnerInfo { full_name: string | null; email: string | null; location: string | null; avatar_url: string | null; enrolled_at: string | null; role: string | null }

export default function AdminAfterschools() {
  const [schools, setSchools] = useState<Afterschool[]>([]);
  const [owners, setOwners] = useState<Record<string, OwnerInfo>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "approved" | "all">("pending");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("afterschools").select("*").order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter);
    const { data } = await q;
    const list = (data as Afterschool[]) || [];
    setSchools(list);

    // Load the applying instructors' personal details (admin is staff → may read students).
    const ownerIds = Array.from(new Set(list.map((s) => s.owner_id).filter(Boolean)));
    if (ownerIds.length > 0) {
      const { data: people } = await supabase.from("students").select("id, full_name, first_name, last_name, email, location, avatar_url, enrolled_at, role").in("id", ownerIds);
      const map: Record<string, OwnerInfo> = {};
      (people || []).forEach((p: any) => {
        map[p.id] = {
          full_name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || null,
          email: p.email || null,
          location: p.location || null,
          avatar_url: p.avatar_url || null,
          enrolled_at: p.enrolled_at || null,
          role: p.role || null,
        };
      });
      setOwners(map);
    } else {
      setOwners({});
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);

  const setStatus = async (s: Afterschool, status: Afterschool["status"]) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/afterschool/set-status", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ afterschoolId: s.id, status }),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.error || "Could not update."); return; }
    showToast(`"${s.name}" → ${status}`);
    await load();
  };

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "2rem" }}>
      {toast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem" }}>{toast}</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <GraduationCap size={26} color="var(--accent-electric)" /> Afterschool Review
        </h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value as any)} style={{ padding: "0.5rem 1rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="all">All</option>
        </select>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "3rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={28} /></div>
      ) : schools.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "14px", border: "1px solid var(--primary-border)" }}>Nothing here.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {schools.map((s) => {
              const owner = owners[s.owner_id] || null;
              return (
            <div key={s.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", overflow: "hidden" }}>
              {/* School row */}
              <div style={{ padding: "1.25rem", display: "flex", gap: "1rem", alignItems: "flex-start", flexWrap: "wrap" }}>
                <div style={{ width: "52px", height: "52px", borderRadius: "12px", background: s.theme_color || "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "1.3rem", flexShrink: 0 }}>{s.name.charAt(0).toUpperCase()}</div>
                <div style={{ flex: 1, minWidth: "200px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <strong style={{ color: "var(--text-main)", fontSize: "1.05rem" }}>{s.name}</strong>
                    {s.category && <span className="badge badge-blue">{s.category}</span>}
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: s.status === "approved" ? "var(--accent-green)" : s.status === "pending" ? "var(--accent-gold)" : "var(--accent-red)" }}>{s.status}</span>
                  </div>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", marginTop: "0.25rem" }}>{s.tagline || "—"}</p>
                  {s.about && <div className="lessonRichContent" style={{ fontSize: "0.85rem", marginTop: "0.5rem", maxHeight: "100px", overflow: "hidden", opacity: 0.85 }} dangerouslySetInnerHTML={{ __html: s.about }} />}
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {s.status !== "approved" && <button className="btn-primary btn-sm" onClick={() => setStatus(s, "approved")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Check size={14} /> Approve</button>}
                  {s.status === "approved" && <button className="btn-outline btn-sm" onClick={() => setStatus(s, "suspended")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Pause size={14} /> Suspend</button>}
                  {s.status === "suspended" && <button className="btn-outline btn-sm" onClick={() => setStatus(s, "approved")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Play size={14} /> Reinstate</button>}
                  {s.status === "pending" && <button className="btn-outline btn-sm" onClick={() => setStatus(s, "rejected")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><X size={14} /> Reject</button>}
                </div>
              </div>

              {/* Instructor personal details */}
              <div style={{ borderTop: "1px solid var(--primary-border)", background: "var(--primary-dark)", padding: "0.85rem 1.25rem", display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: owner?.avatar_url ? `center/cover no-repeat url(${owner.avatar_url})` : "var(--accent-electric-dim)", border: "2px solid var(--primary-border)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent-electric)", fontWeight: 800, fontSize: "0.9rem", flexShrink: 0 }}>
                  {!owner?.avatar_url && <User size={16} />}
                </div>
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <div style={{ fontWeight: 700, color: "var(--text-main)", fontSize: "0.9rem" }}>{owner?.full_name || "Unknown instructor"}</div>
                  <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "0.15rem" }}>
                    {owner?.email && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.78rem", color: "var(--text-muted)" }}><Mail size={12} /> {owner.email}</span>}
                    {owner?.location && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.78rem", color: "var(--text-muted)" }}><MapPin size={12} /> {owner.location}</span>}
                    {owner?.enrolled_at && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.78rem", color: "var(--text-muted)" }}><Clock size={12} /> Joined {new Date(owner.enrolled_at).toLocaleDateString()}</span>}
                    {owner?.role && <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--accent-electric)", textTransform: "capitalize" }}>{owner.role}</span>}
                  </div>
                </div>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)" }}>Applied {new Date(s.created_at).toLocaleDateString()}</span>
              </div>
            </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
