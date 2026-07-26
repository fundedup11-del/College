"use client";

/**
 * Direct (1:1) messages.
 *
 * Uses messages.recipient_id for private threads (distinct from the room-based
 * community chat). Recipients come from /api/messages/recipients (role-scoped,
 * since RLS prevents students from listing other users directly).
 */
import React, { useEffect, useRef, useState, useCallback } from "react";
import { Send, MessageSquare, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface DM {
  id: string;
  sender_id: string;
  recipient_id: string | null;
  sender_name: string | null;
  content: string;
  created_at: string;
}

interface Recipient {
  id: string;
  name: string;
  role: string;
}

export default function DirectMessagesPage() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<DM[]>([]);
  const [text, setText] = useState("");
  const [loadingRecipients, setLoadingRecipients] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const { data: { user: u } } = await supabase.auth.getUser();
      if (!u) return;
      const name = u.user_metadata?.full_name || u.email?.split("@")[0] || "Me";
      setUser({ id: u.id, name });

      const { data: { session } } = await supabase.auth.getSession();
      try {
        const res = await fetch("/api/messages/recipients", {
          headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
        });
        const data = await res.json();
        if (res.ok) setRecipients(data.recipients || []);
        else setError(data.error || "Could not load contacts.");
      } catch {
        setError("Could not load contacts.");
      } finally {
        setLoadingRecipients(false);
      }
    })();
  }, []);

  const loadThread = useCallback(async (otherId: string, myId: string) => {
    setLoadingThread(true);
    const { data } = await supabase
      .from("messages")
      .select("id, sender_id, recipient_id, sender_name, content, created_at")
      .or(
        `and(sender_id.eq.${myId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${myId})`
      )
      .order("created_at", { ascending: true })
      .limit(200);
    setThread((data as DM[]) || []);
    setLoadingThread(false);
  }, []);

  useEffect(() => {
    if (!activeId || !user) return;
    (async () => { await loadThread(activeId, user.id); })();

    // Live updates: refetch the thread whenever a DM involving me is inserted.
    const channel = supabase
      .channel(`dm-${user.id}-${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload: { new: DM }) => {
          const m = payload.new as DM;
          const involvesPair =
            (m.sender_id === user.id && m.recipient_id === activeId) ||
            (m.sender_id === activeId && m.recipient_id === user.id);
          if (involvesPair) setThread((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeId, user, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread]);

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed || !activeId || !user) return;
    setText("");
    const optimistic: DM = {
      id: `opt-${Date.now()}`,
      sender_id: user.id,
      recipient_id: activeId,
      sender_name: user.name,
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setThread((prev) => [...prev, optimistic]);

    const { error } = await supabase.from("messages").insert({
      sender_id: user.id,
      recipient_id: activeId,
      sender_name: user.name,
      content: trimmed,
    });
    if (error) {
      setError("Message failed to send.");
    } else {
      // Notify the recipient in-app.
      await supabase.from("notifications").insert({
        user_id: activeId,
        title: `💬 New message from ${user.name}`,
        message: trimmed.length > 120 ? `${trimmed.slice(0, 120)}…` : trimmed,
        type: "message",
        link: "/dashboard/messages",
      });
    }
  };

  const activeRecipient = recipients.find((r) => r.id === activeId);

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "1.5rem", height: "calc(100vh - 120px)", display: "flex", flexDirection: "column" }}>
      <style>{`
        .contact-btn { transition: all 0.2s ease; border-left: 3px solid transparent !important; }
        .contact-btn:hover { background: rgba(255,255,255,0.03) !important; }
        .contact-btn.active { background: var(--accent-electric-dim) !important; border-left-color: var(--accent-electric) !important; }
        .chat-bubble { animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
        @keyframes popIn { from { opacity: 0; transform: scale(0.95) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
      `}</style>
      <h1 style={{ fontSize: "clamp(1.5rem, 4vw, 2.2rem)", fontWeight: 900, color: "var(--text-main)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.6rem", letterSpacing: "-0.02em" }}>
        <MessageSquare size={26} color="var(--accent-electric)" style={{ filter: "drop-shadow(0 0 12px rgba(79,70,229,0.5))" }} /> Direct Messages
      </h1>

      {error && <p style={{ color: "var(--accent-red)", fontSize: "0.85rem", marginBottom: "0.75rem" }}>{error}</p>}

      <div style={{ flex: 1, display: "flex", gap: "1rem", minHeight: 0, background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", overflow: "hidden" }}>
        {/* Contacts */}
        <div style={{ width: "260px", borderRight: "1px solid var(--primary-border)", overflowY: "auto", flexShrink: 0 }}>
          <div style={{ padding: "0.9rem 1rem", borderBottom: "1px solid var(--primary-border)", fontWeight: 700, color: "var(--text-main)" }}>Contacts</div>
          {loadingRecipients ? (
            <div style={{ padding: "1.5rem", textAlign: "center", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={20} /></div>
          ) : recipients.length === 0 ? (
            <div style={{ padding: "1.5rem", color: "var(--text-muted)", fontSize: "0.85rem" }}>No contacts available.</div>
          ) : (
            recipients.map((r) => (
              <button
                key={r.id}
                className={`contact-btn ${activeId === r.id ? 'active' : ''}`}
                onClick={() => setActiveId(r.id)}
                style={{
                  width: "100%", textAlign: "left", padding: "1rem 1.25rem", border: "none", cursor: "pointer",
                  borderBottom: "1px solid var(--primary-border)",
                  color: activeId === r.id ? "var(--accent-electric)" : "var(--text-main)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "var(--primary-dark)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.9rem", color: "var(--text-muted)", flexShrink: 0 }}>
                    {r.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.95rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "capitalize", fontWeight: 600 }}>{r.role}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Thread */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {!activeId ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", gap: "0.75rem" }}>
              <MessageSquare size={40} style={{ opacity: 0.25 }} />
              <p>Select a contact to start chatting.</p>
            </div>
          ) : (
            <>
              <div style={{ padding: "0.9rem 1.25rem", borderBottom: "1px solid var(--primary-border)", fontWeight: 700, color: "var(--text-main)" }}>
                {activeRecipient?.name}
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {loadingThread ? (
                  <div style={{ margin: "auto", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={22} /></div>
                ) : thread.length === 0 ? (
                  <div style={{ margin: "auto", color: "var(--text-muted)" }}>No messages yet. Say hello!</div>
                ) : (
                  thread.map((m) => {
                    const isMe = m.sender_id === user?.id;
                    return (
                      <div key={m.id} className="chat-bubble" style={{ display: "flex", flexDirection: "column", alignItems: isMe ? "flex-end" : "flex-start" }}>
                        <div style={{ 
                          maxWidth: "75%", 
                          padding: "0.75rem 1.1rem", 
                          borderRadius: isMe ? "18px 18px 4px 18px" : "18px 18px 18px 4px", 
                          background: isMe ? "linear-gradient(135deg, var(--accent-electric), #3b82f6)" : "var(--primary-dark)", 
                          color: isMe ? "#fff" : "var(--text-main)", 
                          fontSize: "0.95rem", 
                          lineHeight: 1.5,
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                          border: isMe ? "none" : "1px solid var(--primary-border)"
                        }}>
                          {m.content}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.35rem", fontWeight: 600, padding: "0 0.25rem" }}>
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>
              <div style={{ padding: "1rem", borderTop: "1px solid var(--primary-border)", display: "flex", gap: "0.5rem" }}>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") send(); }}
                  placeholder="Type your message..."
                  style={{ flex: 1, padding: "0.85rem 1.25rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "999px", color: "var(--text-main)", outline: "none", fontSize: "0.95rem" }}
                />
                <button className="btn-primary" onClick={send} disabled={!text.trim()} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.85rem 1.5rem", borderRadius: "999px", fontWeight: 700 }}>
                  <Send size={18} /> Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
