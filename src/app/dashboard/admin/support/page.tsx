"use client";

/**
 * Admin/instructor support ticket queue.
 *
 * Staff can read all tickets (RLS via is_staff), filter by status, write a
 * response, and change status. Responding notifies the student in-app.
 */
import React, { useEffect, useState, useCallback } from "react";
import { LifeBuoy, Loader2, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface Ticket {
  id: string;
  user_id: string;
  email: string | null;
  category: string | null;
  subject: string | null;
  message: string;
  status: string;
  response: string | null;
  created_at: string;
}

const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("open");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    let query = supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false });
    if (filter !== "all") query = query.eq("status", filter);
    const { data, error } = await query;
    if (error) {
      setError(error.message);
    } else {
      setTickets((data as Ticket[]) || []);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);

  const respond = async (ticket: Ticket, newStatus: string) => {
    setSavingId(ticket.id);
    const responseText = drafts[ticket.id] ?? ticket.response ?? "";
    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("support_tickets")
      .update({
        response: responseText || null,
        status: newStatus,
        responder_id: user?.id ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticket.id);

    if (!error) {
      // Notify the student that their ticket was updated.
      if (responseText) {
        await supabase.from("notifications").insert({
          user_id: ticket.user_id,
          title: `Support update: ${ticket.subject || ticket.category || "Your ticket"}`,
          message: responseText,
          type: "support",
          link: "/dashboard/community",
        });
      }
      await load();
    } else {
      setError(error.message);
    }
    setSavingId(null);
  };

  const badgeColor = (status: string) =>
    status === "open" ? "var(--accent-red)"
    : status === "in_progress" ? "var(--accent-gold)"
    : status === "resolved" ? "var(--accent-green)"
    : "var(--text-muted)";

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "2rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <LifeBuoy size={26} color="var(--accent-electric)" /> Support Tickets
        </h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: "0.5rem 1rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }}>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
          <option value="all">All</option>
        </select>
      </div>

      {error && (
        <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid var(--accent-red)", color: "var(--accent-red)", padding: "0.85rem 1rem", borderRadius: "8px", marginBottom: "1rem" }}>
          Could not load tickets: {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "3rem", color: "var(--text-muted)" }}>
          <Loader2 className="animate-spin" size={28} />
        </div>
      ) : tickets.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
          No tickets in this view.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {tickets.map((t) => (
            <div key={t.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1.25rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
                <div>
                  <strong style={{ color: "var(--text-main)" }}>{t.subject || t.category || "Support request"}</strong>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {t.email || t.user_id} · {new Date(t.created_at).toLocaleString()}
                  </div>
                </div>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: badgeColor(t.status), border: `1px solid ${badgeColor(t.status)}`, padding: "0.2rem 0.6rem", borderRadius: "999px" }}>
                  {t.status.replace("_", " ")}
                </span>
              </div>
              <p style={{ color: "var(--text-secondary)", whiteSpace: "pre-wrap", margin: "0.5rem 0 1rem", lineHeight: 1.5 }}>{t.message}</p>

              {t.response && (
                <div style={{ background: "rgba(0,0,0,0.04)", borderLeft: "3px solid var(--accent-green)", padding: "0.6rem 0.9rem", borderRadius: "6px", marginBottom: "0.85rem", fontSize: "0.88rem", color: "var(--text-main)" }}>
                  <strong>Response:</strong> {t.response}
                </div>
              )}

              <textarea
                rows={2}
                placeholder="Write a response to the student..."
                value={drafts[t.id] ?? t.response ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [t.id]: e.target.value }))}
                style={{ width: "100%", padding: "0.7rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit" }}
              />
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem", flexWrap: "wrap" }}>
                <button className="btn-primary btn-sm" disabled={savingId === t.id} onClick={() => respond(t, "in_progress")} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                  <Send size={14} /> Reply &amp; mark In Progress
                </button>
                <button className="btn-ghost btn-sm" disabled={savingId === t.id} onClick={() => respond(t, "resolved")}>
                  Resolve
                </button>
                <button className="btn-ghost btn-sm" disabled={savingId === t.id} onClick={() => respond(t, "closed")}>
                  Close
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
