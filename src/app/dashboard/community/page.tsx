"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { MessageSquare, Users, HelpCircle, Bell, Search, Send, FileText, X, CheckCircle } from "lucide-react";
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



export default function CommunityPage() {
  const { courses, enrolledCourseIds } = useCourses();

  const dynamicRooms = React.useMemo(() => {
    const base = [{ id: 'general', label: 'General Discussion', icon: <Users size={18} /> }];
    const enrolled = courses.filter(c => enrolledCourseIds.includes(c.id));
    enrolled.forEach(c => {
      base.push({ id: `course-${c.id}`, label: c.title, icon: <MessageSquare size={18} /> });
    });
    return base;
  }, [courses, enrolledCourseIds]);

  const [activeTab, setActiveTab] = useState<"discussions" | "announcements" | "support">("discussions");
  const [activeRoom, setActiveRoom] = useState("general");
  const [messages, setMessages] = useState<Message[]>([]);
  const [announcements, setAnnouncements] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [newAnnouncement, setNewAnnouncement] = useState({ title: "", content: "", priority: "Normal" });
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [supportCategory, setSupportCategory] = useState("Technical Issue");
  const [supportText, setSupportText] = useState("");
  const [supportSent, setSupportSent] = useState(false);
  const [myTickets, setMyTickets] = useState<any[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => setUser(user));
  }, []);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("room", activeRoom)
      .order("created_at", { ascending: true })
      .limit(50);

    if (!error && data) setMessages(data as Message[]);
    
    // Also fetch announcements
    const { data: annData } = await supabase
      .from("messages")
      .select("*")
      .eq("room", "announcements")
      .order("created_at", { ascending: false })
      .limit(20);
      
    if (annData) setAnnouncements(annData as Message[]);
    
    setLoading(false);
  }, [activeRoom]);

  useEffect(() => {
    (async () => { await fetchMessages(); })();

    const channel = supabase
      .channel(`room-${activeRoom}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room=eq.${activeRoom}` },
        (payload: any) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();
      
    const annChannel = supabase
      .channel(`room-announcements`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room=eq.announcements` },
        (payload: any) => {
          setAnnouncements((prev) => [payload.new as Message, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(annChannel);
    };
  }, [activeRoom, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const trimmed = newMessage.trim();
    if (!trimmed) return;

    const senderName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Student";
    const senderRole = user?.user_metadata?.role || "student";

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
    setNewMessage("");

    await supabase.from("messages").insert({
      sender_id: user?.id,
      sender_name: senderName,
      sender_role: senderRole,
      content: trimmed,
      room: activeRoom,
    });
  };

  const handleSendAnnouncement = async () => {
    if (!newAnnouncement.title || !newAnnouncement.content) return;
    
    const senderName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Admin";
    const contentPayload = `[${newAnnouncement.priority}] ${newAnnouncement.title}\n\n${newAnnouncement.content}`;
    
    await supabase.from("messages").insert({
      sender_id: user?.id,
      sender_name: senderName,
      sender_role: "admin",
      content: contentPayload,
      room: "announcements",
    });
    
    setNewAnnouncement({ title: "", content: "", priority: "Normal" });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const loadMyTickets = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setMyTickets(data);
  }, [user]);

  useEffect(() => {
    if (activeTab === "support") (async () => { await loadMyTickets(); })();
  }, [activeTab, loadMyTickets]);

  const handleSupportSubmit = async () => {
    if (!user?.id || !supportText.trim()) return;
    const senderName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Student";
    const { error } = await supabase.from("support_tickets").insert({
      user_id: user.id,
      email: user?.email || null,
      category: supportCategory,
      subject: supportCategory,
      message: supportText.trim(),
      status: "open",
    });
    if (error) {
      // Surface failure rather than silently pretending success.
      console.error("Support ticket failed:", error.message);
      return;
    }
    // Notify the student in-app that the ticket was logged.
    await supabase.from("notifications").insert({
      user_id: user.id,
      title: "Support ticket received",
      message: `We received your "${supportCategory}" request. Our team will respond soon. Track it under Community → Ask Support.`,
      type: "support",
      link: "/dashboard/community",
    });
    setSupportSent(true);
    setSupportText("");
    (async () => { await loadMyTickets(); })();
    setTimeout(() => setSupportSent(false), 4000);
  };

  const filteredMessages = searchQuery
    ? messages.filter(
        (m) =>
          m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.sender_name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : messages;

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString();
  };
  
  const parseAnnouncement = (content: string) => {
    const match = content.match(/^\[(.*?)\] (.*?)\n\n([\s\S]*)$/);
    if (match) {
      return { priority: match[1], title: match[2], body: match[3] };
    }
    return { priority: "Normal", title: "Announcement", body: content };
  };

  const groupedMessages: { date: string; msgs: Message[] }[] = [];
  filteredMessages.forEach((msg) => {
    const dateLabel = formatDate(msg.created_at);
    const last = groupedMessages[groupedMessages.length - 1];
    if (last && last.date === dateLabel) {
      last.msgs.push(msg);
    } else {
      groupedMessages.push({ date: dateLabel, msgs: [msg] });
    }
  });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slideIn { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
        .comm-bubble { animation: slideIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) backwards; }
        .comm-wrapper {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem;
          display: flex;
          gap: 2rem;
          height: calc(100vh - 100px);
        }
        .comm-sidebar {
          width: 220px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .comm-mobile-tabs { display: none; }
        .comm-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }

        @media (max-width: 767px) {
          .comm-wrapper {
            flex-direction: column;
            padding: 0.75rem;
            height: auto;
            min-height: calc(100vh - 80px);
            gap: 0.75rem;
          }
          .comm-sidebar { display: none; }
          .comm-mobile-tabs {
            display: flex;
            flex-direction: column;
            gap: 0.4rem;
            flex-shrink: 0;
          }
          .comm-tabs-row,
          .comm-channels-row {
            display: flex;
            overflow-x: auto;
            gap: 0.4rem;
            padding-bottom: 4px;
            scrollbar-width: none;
            -ms-overflow-style: none;
          }
          .comm-tabs-row::-webkit-scrollbar,
          .comm-channels-row::-webkit-scrollbar { display: none; }
          .comm-tab-btn {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;
            padding: 0.45rem 0.9rem;
            border: none;
            border-radius: 20px;
            font-size: 0.82rem;
            font-weight: 600;
            cursor: pointer;
            white-space: nowrap;
            flex-shrink: 0;
            transition: all 0.15s;
          }
          .comm-tab-btn.active {
            background: var(--accent-electric-dim);
            color: var(--accent-electric);
          }
          .comm-tab-btn:not(.active) {
            background: rgba(255,255,255,0.05);
            color: var(--text-muted);
          }
          .comm-ch-btn {
            display: inline-flex;
            align-items: center;
            padding: 0.3rem 0.65rem;
            border: none;
            border-radius: 14px;
            font-size: 0.75rem;
            font-weight: 500;
            cursor: pointer;
            white-space: nowrap;
            flex-shrink: 0;
            transition: all 0.15s;
          }
          .comm-ch-btn.active {
            background: rgba(0,198,255,0.15);
            color: var(--accent-electric);
          }
          .comm-ch-btn:not(.active) {
            background: rgba(255,255,255,0.04);
            color: var(--text-secondary);
          }
          .comm-main {
            min-height: 60vh;
          }
          .comm-chat-hdr {
            flex-direction: column !important;
            align-items: flex-start !important;
          }
          .comm-chat-hdr-search { width: 100%; }
          .comm-chat-hdr-search input { width: 100% !important; box-sizing: border-box; }
          .comm-bubble { max-width: 85% !important; }
        }
      `}} />

      <div className="comm-wrapper">

        {/* ── Desktop Sidebar ── */}
        <div className="comm-sidebar">
          <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "1rem" }}>Community</h2>

          {[
            { id: "discussions", icon: <Users size={18} />, label: "Discussions" },
            { id: "announcements", icon: <Bell size={18} />, label: "Announcements" },
            { id: "support", icon: <HelpCircle size={18} />, label: "Ask Support" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              style={{
                display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.85rem 1.1rem",
                background: activeTab === item.id ? "var(--accent-electric-dim)" : "transparent",
                color: activeTab === item.id ? "var(--accent-electric)" : "var(--text-muted)",
                border: "none", borderRadius: "10px", fontWeight: 700, cursor: "pointer",
                transition: "all 0.2s", textAlign: "left", width: "100%", fontSize: "0.95rem",
                borderLeft: activeTab === item.id ? "4px solid var(--accent-electric)" : "4px solid transparent"
              }}
              onMouseEnter={(e) => { if (activeTab !== item.id) e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}
              onMouseLeave={(e) => { if (activeTab !== item.id) e.currentTarget.style.background = 'transparent'; }}
            >
              {item.icon} {item.label}
            </button>
          ))}

          {activeTab === "discussions" && (
            <>
              <div style={{ marginTop: "1rem", color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", paddingLeft: "0.5rem" }}>
                CHANNELS
              </div>
              {dynamicRooms.map((room) => (
                <button
                  key={room.id}
                  onClick={() => setActiveRoom(room.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.6rem 1rem",
                    background: activeRoom === room.id ? "rgba(79,70,229,0.12)" : "transparent",
                    color: activeRoom === room.id ? "var(--accent-electric)" : "var(--text-secondary)",
                    border: "none", borderRadius: "8px", fontSize: "0.9rem", fontWeight: 600,
                    cursor: "pointer", transition: "all 0.15s", textAlign: "left", width: "100%"
                  }}
                  onMouseEnter={(e) => { if (activeRoom !== room.id) e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; }}
                  onMouseLeave={(e) => { if (activeRoom !== room.id) e.currentTarget.style.background = 'transparent'; }}
                >
                  <span style={{ opacity: 0.5 }}>#</span> {room.label}
                </button>
              ))}
            </>
          )}
        </div>

        {/* ── Mobile Tabs ── */}
        <div className="comm-mobile-tabs">
          <div className="comm-tabs-row">
            {[
              { id: "discussions", icon: <Users size={14} />, label: "Discussions" },
              { id: "announcements", icon: <Bell size={14} />, label: "Announcements" },
              { id: "support", icon: <HelpCircle size={14} />, label: "Ask Support" },
            ].map((item) => (
              <button
                key={item.id}
                className={`comm-tab-btn${activeTab === item.id ? " active" : ""}`}
                onClick={() => setActiveTab(item.id as any)}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </div>

          {activeTab === "discussions" && (
            <div className="comm-channels-row">
              {dynamicRooms.map((room) => (
                <button
                  key={room.id}
                  className={`comm-ch-btn${activeRoom === room.id ? " active" : ""}`}
                  onClick={() => setActiveRoom(room.id)}
                >
                  # {room.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Main Content ── */}
        <div className="comm-main" style={{ background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>

          {/* === DISCUSSIONS TAB === */}
          {activeTab === "discussions" && (
            <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="comm-chat-hdr" style={{ padding: "1rem 1.5rem", borderBottom: "1px solid var(--primary-border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(0,0,0,0.08)", gap: "0.75rem" }}>
                <div>
                  <h3 style={{ margin: 0, color: "var(--text-main)", fontWeight: 700 }}>
                    # {dynamicRooms.find((r) => r.id === activeRoom)?.label}
                  </h3>
                  <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.8rem" }}>
                    {messages.length} messages · Live updates enabled
                  </p>
                </div>
                <div className="comm-chat-hdr-search" style={{ position: "relative" }}>
                  <Search size={15} style={{ position: "absolute", left: "0.7rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ padding: "0.5rem 1rem 0.5rem 2.2rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontSize: "0.85rem", outline: "none" }}
                  />
                </div>
              </div>

              <div style={{ flex: 1, overflowY: "auto", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "0" }}>
                {loading ? (
                  <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto" }}>Loading messages…</div>
                ) : groupedMessages.length === 0 ? (
                  <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto" }}>
                    <MessageSquare size={40} style={{ opacity: 0.3, marginBottom: "1rem" }} />
                    <p>No messages yet. Be the first to say something!</p>
                  </div>
                ) : (
                  groupedMessages.map(({ date, msgs }) => (
                    <div key={date}>
                      <div style={{ textAlign: "center", margin: "1rem 0", position: "relative" }}>
                        <span style={{ background: "var(--primary-card)", padding: "0.25rem 1rem", borderRadius: "20px", color: "var(--text-muted)", fontSize: "0.75rem", border: "1px solid var(--primary-border)" }}>{date}</span>
                      </div>
                      {msgs.map((msg) => {
                        const isMe = !!user?.id && msg.sender_id === user.id;
                        const isStaff = msg.sender_role === "admin" || msg.sender_role === "instructor";
                        return (
                          <div key={msg.id} style={{ display: "flex", gap: "0.75rem", marginBottom: "1.25rem", flexDirection: isMe ? "row-reverse" : "row" }}>
                            <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: isStaff ? "var(--accent-electric)" : isMe ? "#7c3aed" : "#4b5563", display: "flex", justifyContent: "center", alignItems: "center", color: "#fff", fontWeight: 700, fontSize: "0.9rem", flexShrink: 0 }}>
                              {msg.sender_name.charAt(0).toUpperCase()}
                            </div>
                            <div className="comm-bubble" style={{ maxWidth: "75%", textAlign: isMe ? "right" : "left", animationDelay: `${msgs.indexOf(msg) * 0.05}s` }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.3rem", flexDirection: isMe ? "row-reverse" : "row" }}>
                                <span style={{ fontWeight: 800, fontSize: "0.9rem", color: isStaff ? "var(--accent-electric)" : "var(--text-main)" }}>
                                  {msg.sender_name}
                                </span>
                                {isStaff && (
                                  <span className="badge badge-blue" style={{ fontSize: "0.65rem", padding: "0.15rem 0.5rem", borderRadius: "4px" }}>Instructor</span>
                                )}
                                <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 600 }}>{formatTime(msg.created_at)}</span>
                              </div>
                              <div style={{ display: "inline-block", background: isMe ? "linear-gradient(135deg, var(--accent-electric), #3b82f6)" : "var(--primary-dark)", color: isMe ? "#fff" : "var(--text-main)", padding: "0.75rem 1.1rem", borderRadius: isMe ? "16px 16px 4px 16px" : "16px 16px 16px 4px", lineHeight: 1.5, fontSize: "0.95rem", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", border: isMe ? "none" : "1px solid var(--primary-border)" }}>
                                {msg.content}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              <div style={{ padding: "1rem 1.5rem", borderTop: "1px solid var(--primary-border)", background: "rgba(0,0,0,0.06)" }}>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-end" }}>
                  <textarea
                    rows={1}
                    placeholder={`Message #${dynamicRooms.find((r) => r.id === activeRoom)?.label}`}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    style={{ flex: 1, padding: "0.85rem 1.25rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "24px", color: "var(--text-main)", resize: "none", fontSize: "0.95rem", outline: "none", fontFamily: "inherit", overflow: "hidden" }}
                  />
                  <button
                    className="btn-primary"
                    onClick={handleSend}
                    disabled={!newMessage.trim()}
                    style={{ padding: "0.85rem 1.5rem", display: "flex", alignItems: "center", gap: "0.5rem", borderRadius: "24px", fontWeight: 700 }}
                  >
                    <Send size={18} /> Send
                  </button>
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "0.5rem" }}>
                  Press Enter to send · Shift+Enter for new line
                </p>
              </div>
            </div>
          )}

          {/* === ANNOUNCEMENTS TAB === */}
          {activeTab === "announcements" && (
            <div style={{ padding: "2rem", overflowY: "auto", height: "100%", display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
                <h2 style={{ color: "var(--text-main)", margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Bell size={22} color="var(--accent-electric)" /> Platform Announcements
                </h2>
              </div>
              
              {(user?.user_metadata?.role === "admin" || user?.user_metadata?.role === "instructor") && (
                <div style={{ background: "var(--primary-dark)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)", marginBottom: "2rem" }}>
                  <h3 style={{ fontSize: "1rem", color: "var(--text-main)", marginBottom: "1rem" }}>Post New Announcement</h3>
                  <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: "block", color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Title</label>
                      <input 
                        type="text" 
                        value={newAnnouncement.title}
                        onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                        style={{ width: "100%", padding: "0.75rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", boxSizing: "border-box" }}
                        placeholder="e.g., Level 3 Exam Released"
                      />
                    </div>
                    <div style={{ width: "150px" }}>
                      <label style={{ display: "block", color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Priority</label>
                      <select 
                        value={newAnnouncement.priority}
                        onChange={(e) => setNewAnnouncement({...newAnnouncement, priority: e.target.value})}
                        style={{ width: "100%", padding: "0.75rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }}
                      >
                        <option>Normal</option>
                        <option>High</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom: "1rem" }}>
                    <label style={{ display: "block", color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Message</label>
                    <textarea 
                      rows={3} 
                      value={newAnnouncement.content}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                      style={{ width: "100%", padding: "0.75rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", boxSizing: "border-box" }}
                      placeholder="Write your announcement here..."
                    />
                  </div>
                  <button className="btn-primary" onClick={handleSendAnnouncement} disabled={!newAnnouncement.title || !newAnnouncement.content}>Post Announcement</button>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem", flex: 1 }}>
                {announcements.length === 0 && (
                  <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "3rem 0" }}>
                    <Bell size={40} style={{ opacity: 0.3, marginBottom: "1rem", display: "inline-block" }} />
                    <p>No announcements yet.</p>
                  </div>
                )}
                {announcements.map((a) => {
                  const parsed = parseAnnouncement(a.content);
                  return (
                  <div key={a.id} style={{ background: "rgba(255,255,255,0.03)", padding: "1.5rem", borderRadius: "12px", borderLeft: parsed.priority === "High" ? "4px solid #ef4444" : "4px solid var(--accent-electric)", transition: "all 0.2s" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem", alignItems: "flex-start", gap: "1rem" }}>
                      <h3 style={{ margin: 0, color: "var(--text-main)", fontSize: "1.05rem" }}>{parsed.title}</h3>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
                        {parsed.priority === "High" && <span className="badge badge-red" style={{ fontSize: "0.7rem" }}>IMPORTANT</span>}
                        <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>{formatDate(a.created_at)} · {formatTime(a.created_at)}</span>
                      </div>
                    </div>
                    <p style={{ color: "var(--text-secondary)", margin: 0, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{parsed.body}</p>
                    <div style={{ marginTop: "1rem", fontSize: "0.8rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "var(--accent-electric)", color: "#000", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
                        {a.sender_name.charAt(0)}
                      </div>
                      Posted by {a.sender_name}
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* === SUPPORT TAB === */}
          {activeTab === "support" && (
            <div style={{ padding: "2rem", display: "flex", flexDirection: "column", alignItems: "center", height: "100%", overflowY: "auto", textAlign: "center" }}>
              {supportSent && (
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", background: "rgba(16,185,129,0.12)", border: "1px solid var(--accent-green)", color: "var(--text-main)", padding: "0.85rem 1.1rem", borderRadius: "10px", marginBottom: "1.5rem", width: "100%", maxWidth: "500px" }}>
                  <CheckCircle size={20} color="var(--accent-green)" />
                  <span style={{ fontSize: "0.9rem", textAlign: "left" }}>Ticket submitted. We&apos;ll respond within 24 hours — track its status below.</span>
                </div>
              )}
              <HelpCircle size={48} color="var(--accent-electric)" style={{ marginBottom: "1rem" }} />
              <h2 style={{ color: "var(--text-main)", marginBottom: "0.5rem" }}>Need Help?</h2>
              <p style={{ color: "var(--text-muted)", maxWidth: "400px", marginBottom: "2rem" }}>
                Our support team responds within 24 hours on business days.
              </p>
              <div style={{ width: "100%", maxWidth: "500px", textAlign: "left", background: "var(--primary-dark)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)", boxSizing: "border-box" }}>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={{ display: "block", color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Issue Category</label>
                  <select
                    value={supportCategory}
                    onChange={(e) => setSupportCategory(e.target.value)}
                    style={{ width: "100%", padding: "0.75rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }}
                  >
                    <option>Technical Issue</option>
                    <option>Billing Question</option>
                    <option>Course Access</option>
                    <option>Exam Problem</option>
                    <option>Certificate Request</option>
                    <option>Other</option>
                  </select>
                </div>
                <div style={{ marginBottom: "1.5rem" }}>
                  <label style={{ display: "block", color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>Describe your issue</label>
                  <textarea
                    rows={4}
                    value={supportText}
                    onChange={(e) => setSupportText(e.target.value)}
                    placeholder="Please provide as much detail as possible..."
                    style={{ width: "100%", padding: "0.75rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", fontFamily: "inherit", boxSizing: "border-box" }}
                  />
                </div>
                <button
                  className="btn-primary"
                  style={{ width: "100%", justifyContent: "center" }}
                  disabled={!supportText.trim()}
                  onClick={handleSupportSubmit}
                >
                  Submit Support Ticket
                </button>
              </div>

              {/* My tickets — real status tracking */}
              <div style={{ width: "100%", maxWidth: "500px", marginTop: "2rem", textAlign: "left" }}>
                <h3 style={{ color: "var(--text-main)", fontSize: "1rem", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <FileText size={18} color="var(--accent-electric)" /> My Tickets
                </h3>
                {myTickets.length === 0 ? (
                  <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>You haven&apos;t submitted any tickets yet.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {myTickets.map((t) => {
                      const statusColor: Record<string, string> = {
                        open: "var(--accent-gold)", in_progress: "var(--accent-electric)",
                        resolved: "var(--accent-green)", closed: "var(--text-muted)",
                      };
                      return (
                        <div key={t.id} style={{ background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "1rem" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.4rem" }}>
                            <span style={{ fontWeight: 700, color: "var(--text-main)", fontSize: "0.9rem" }}>{t.category || "Support"}</span>
                            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: statusColor[t.status] || "var(--text-muted)", textTransform: "uppercase" }}>{String(t.status).replace("_", " ")}</span>
                          </div>
                          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: "0 0 0.5rem", whiteSpace: "pre-wrap" }}>{t.message}</p>
                          {t.response && (
                            <div style={{ borderTop: "1px solid var(--primary-border)", paddingTop: "0.5rem", marginTop: "0.5rem" }}>
                              <div style={{ fontSize: "0.72rem", color: "var(--accent-electric)", fontWeight: 700, marginBottom: "0.2rem" }}>Support response</div>
                              <p style={{ color: "var(--text-main)", fontSize: "0.85rem", margin: 0, whiteSpace: "pre-wrap" }}>{t.response}</p>
                            </div>
                          )}
                          <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>{formatDate(t.created_at)} · {formatTime(t.created_at)}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
