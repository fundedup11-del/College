"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Search, Edit, Send, Paperclip, ArrowLeft, MessageSquare } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCourses } from "@/context/CourseContext";

interface Message {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  content: string;
  created_at: string;
  room: string;
}

export default function InstructorMessagesPage() {
  const { courses } = useCourses();

  const dynamicRooms = useMemo(() => {
    const base = [
      { id: 'support', name: 'Support Tickets', course: 'Direct Assistance' },
      { id: 'general', name: 'General Discussion', course: 'Platform Wide' },
      { id: 'announcements', name: 'Announcements', course: 'All Students' },
    ];
    courses.forEach(c => {
      base.push({ id: `course-${c.id}`, name: c.title, course: (c as any).code || (c as any).subtitle || 'Course Channel' });
    });
    return base;
  }, [courses]);

  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [myRole, setMyRole] = useState<string>("instructor");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }: { data: { user: any } }) => {
      setUser(user);
      if (user) {
        // Authoritative role from students.role (never hardcode/assume).
        const { data: prof } = await supabase
          .from("students")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        setMyRole((prof as { role?: string } | null)?.role || "instructor");
      }
    });
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!activeRoom) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("room", activeRoom)
      .order("created_at", { ascending: true })
      .limit(100);

    if (!error && data) setMessages(data as Message[]);
    setLoading(false);
  }, [activeRoom]);

  useEffect(() => {
    (async () => { await fetchMessages(); })();
    
    if (activeRoom) {
      const channel = supabase
        .channel(`instructor-room-${activeRoom}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `room=eq.${activeRoom}` },
          (payload: any) => {
            setMessages((prev) => [...prev, payload.new as Message]);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [activeRoom, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async () => {
    if (!messageText.trim() || !activeRoom) return;
    
    const senderName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Instructor";
    const senderRole = myRole; // authoritative role resolved from students.role

    const trimmed = messageText.trim();
    setMessageText("");

    const optimistic: Message = {
      id: `opt-${Date.now()}`,
      sender_id: user?.id,
      sender_name: senderName,
      sender_role: senderRole,
      content: trimmed,
      created_at: new Date().toISOString(),
      room: activeRoom,
    };
    setMessages((prev) => [...prev, optimistic]);

    await supabase.from("messages").insert({
      sender_id: user?.id,
      sender_name: senderName,
      sender_role: senderRole,
      content: trimmed,
      room: activeRoom,
    });
  };

  const currentRoomInfo = dynamicRooms.find(r => r.id === activeRoom);
  const isMobileChat = activeRoom !== null;

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", height: "calc(100vh - 128px)", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.25rem" }}>Messages &amp; Support</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "clamp(0.82rem, 2vw, 1rem)" }}>Monitor channels and assist students.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0, flex: 1, display: "flex", overflow: "hidden", minHeight: 0, position: "relative" }}>

        {/* Chat List — hidden on mobile when a chat is open */}
        <div className="chat-list-panel" style={{
          width: "300px", borderRight: "1px solid var(--primary-border)", display: "flex", flexDirection: "column", flexShrink: 0
        }}>
          <div style={{ padding: "1rem", borderBottom: "1px solid var(--primary-border)" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", margin: 0 }}>Channels</h2>
          </div>

          <div style={{ overflowY: "auto", flex: 1 }}>
            {dynamicRooms.map((room) => (
              <div
                key={room.id}
                onClick={() => setActiveRoom(room.id)}
                style={{
                  padding: "1rem 1.1rem", borderBottom: "1px solid var(--primary-border)", cursor: "pointer",
                  background: activeRoom === room.id ? "var(--accent-electric-dim)" : "transparent",
                  transition: "background 0.2s"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.25rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                    <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: "var(--primary-dark)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0, fontSize: "1.1rem" }}>
                      #
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: "var(--text-main)", fontSize: "0.9rem" }}>{room.name}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--accent-electric)" }}>{room.course}</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat Area */}
        <div className={`chat-area-panel${isMobileChat ? " mobile-chat-open" : ""}`} style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, background: "var(--primary-deeper)" }}>
          {activeRoom && currentRoomInfo ? (
            <>
              {/* Chat Header */}
              <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--primary-border)", display: "flex", alignItems: "center", gap: "0.75rem", background: "var(--primary-card)" }}>
                {/* Back button — mobile only */}
                <button className="mobile-back-btn" onClick={() => setActiveRoom(null)} style={{ background: "none", border: "none", color: "var(--accent-electric)", cursor: "pointer", display: "flex", alignItems: "center", padding: "0.25rem" }}>
                  <ArrowLeft size={20} />
                </button>
                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "var(--primary-dark)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
                  #
                </div>
                <div>
                  <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.05rem" }}>{currentRoomInfo.name}</h2>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{currentRoomInfo.course}</div>
                </div>
              </div>

              {/* Messages */}
              <div style={{ flex: 1, overflowY: "auto", padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                {loading && messages.length === 0 ? (
                  <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto" }}>Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto" }}>
                    <MessageSquare size={40} style={{ opacity: 0.3, marginBottom: "1rem" }} />
                    <p>No messages in this channel yet.</p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMe = !!user?.id && msg.sender_id === user.id;
                    const isStaff = msg.sender_role === "admin" || msg.sender_role === "instructor";
                    return (
                      <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: isMe ? "flex-end" : "flex-start" }}>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.2rem", padding: "0 0.5rem" }}>
                          {msg.sender_name} {isStaff && <span style={{ color: "var(--accent-electric)" }}>(Instructor)</span>}
                        </div>
                        <div style={{
                          maxWidth: "75%",
                          padding: "0.9rem 1.1rem",
                          borderRadius: isMe ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                          background: isMe ? "var(--accent-electric)" : "var(--primary-card)",
                          color: isMe ? "#000" : "var(--text-main)",
                          border: isMe ? "none" : "1px solid var(--primary-border)",
                          fontSize: "0.92rem",
                          lineHeight: 1.5,
                        }}>
                          {msg.content}
                        </div>
                        <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.35rem", padding: "0 0.5rem" }}>{formatTime(msg.created_at)}</div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div style={{ padding: "1rem", background: "var(--primary-card)", borderTop: "1px solid var(--primary-border)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", background: "var(--primary-deeper)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "0.4rem 0.4rem 0.4rem 1rem" }}>
                  <input
                    type="text"
                    placeholder="Type your message..."
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    style={{ flex: 1, background: "transparent", border: "none", color: "var(--text-main)", outline: "none", fontSize: "0.92rem" }}
                    onKeyDown={(e) => { if (e.key === "Enter") sendMessage(); }}
                  />
                  <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <button className="btn-primary" style={{ padding: "0.55rem 0.75rem", borderRadius: "8px" }} onClick={sendMessage}>
                      <Send size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", gap: "1rem", padding: "2rem", textAlign: "center" }}>
              <MessageSquare size={48} style={{ opacity: 0.25 }} />
              <p style={{ fontSize: "1rem" }}>Select a channel to view messages</p>
            </div>
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        /* Desktop: both panels visible side by side */
        @media (min-width: 769px) {
          .chat-list-panel { display: flex !important; }
          .chat-area-panel { display: flex !important; }
          .mobile-back-btn { display: none !important; }
        }
        /* Mobile: show list OR chat, not both */
        @media (max-width: 768px) {
          .chat-list-panel { width: 100% !important; border-right: none !important; }
          .chat-area-panel { display: none !important; position: absolute !important; inset: 0 !important; z-index: 10 !important; }
          .chat-area-panel.mobile-chat-open { display: flex !important; }
          .mobile-back-btn { display: flex !important; }
        }
      `}} />
    </div>
  );
}
