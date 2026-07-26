"use client";
import React, { useState, useEffect, useMemo } from "react";
import { Bell, CheckCircle, MessageCircle, X, Loader2, Info, CheckCircle2, AlertTriangle, FileText, Award } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getDismissedAnnouncements, dismissAnnouncement, dismissAnnouncements } from "@/lib/announcements";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchNotifications() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);

      // 1. Fetch personal notifications from the new 'notifications' table
      const { data: personal } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      // 2. Fetch announcements from community channel (admin → all students)
      const { data: announcements } = await supabase
        .from("messages")
        .select("*")
        .eq("room", "announcements")
        .order("created_at", { ascending: false })
        .limit(10);

      // Map announcements to match notification shape so we can render them together
      const mappedAnnouncements = (announcements || []).map((a: any) => ({
        id: a.id,
        key: `announcement-${a.id}`,
        title: `📢 Announcement from ${a.sender_name || "Admin"}`,
        message: a.content,
        type: 'announcement',
        read: false,
        created_at: a.created_at,
        is_announcement: true
      }));

      const combined = [...(personal || []).map((n: any) => ({ ...n, key: `notification-${n.id}` })), ...mappedAnnouncements].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      // Load dismissed announcements (server-synced, with local fallback)
      const dismissed = await getDismissedAnnouncements(supabase, user.id);

      setNotifications(combined.filter(n => !(n.is_announcement && dismissed.has(n.key))));
      setLoading(false);
    }
    fetchNotifications();
  }, []);

  const dismiss = async (n: any) => {
    if (n.is_announcement) {
      if (userId) await dismissAnnouncement(supabase, userId, n.key);
      setNotifications(prev => prev.filter(x => x.key !== n.key));
    } else {
      await supabase.from("notifications").update({ read: true }).eq("id", n.id);
      setNotifications(prev => prev.filter(x => x.key !== n.key));
    }
  };

  const handleMarkAllRead = async () => {
    // Dismiss personal
    const personalIds = notifications.filter(n => !n.is_announcement).map(n => n.id);
    if (personalIds.length > 0) {
      await supabase.from("notifications").update({ read: true }).in("id", personalIds);
    }

    // Dismiss announcements (server-synced)
    const annKeys = notifications.filter(n => n.is_announcement).map(n => n.key);
    if (userId) await dismissAnnouncements(supabase, userId, annKeys);

    setNotifications([]);
  };

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const getTimeAgo = (dateStr: string) => {
    const diff = now - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 size={18} color="var(--accent-green)" />;
      case 'warning': return <AlertTriangle size={18} color="var(--accent-orange)" />;
      case 'assignment': return <FileText size={18} color="var(--accent-purple)" />;
      case 'exam': return <FileText size={18} color="var(--accent-red)" />;
      case 'certificate': return <Award size={18} color="var(--accent-gold)" />;
      case 'announcement': return <MessageCircle size={18} color="var(--accent-electric)" />;
      default: return <Info size={18} color="var(--accent-electric)" />;
    }
  };

  const getBg = (type: string) => {
    switch (type) {
      case 'success': return "var(--accent-green-dim)";
      case 'warning': return "var(--accent-orange-dim)";
      case 'assignment': return "var(--accent-purple-dim)";
      case 'exam': return "var(--accent-red-dim)";
      case 'certificate': return "var(--accent-gold-dim)";
      case 'announcement': return "var(--accent-electric-dim)";
      default: return "var(--accent-electric-dim)";
    }
  };

  const visible = notifications.filter(n => !n.read);

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }
        .noti-card { transition: all 0.25s ease; animation: fadeUp 0.4s ease backwards; }
        .noti-card:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(0,0,0,0.3); border-color: var(--primary-border-hover, #3f3f46); background: linear-gradient(to right, var(--primary-card), rgba(255,255,255,0.02)); }
        .dismiss-btn { opacity: 0; transition: opacity 0.2s ease, background 0.2s ease; border-radius: 50%; padding: 0.3rem; display: flex; align-items: center; justify-content: center; }
        .noti-card:hover .dismiss-btn { opacity: 1; }
        .dismiss-btn:hover { background: rgba(255,255,255,0.1); color: #fff !important; }
      `}</style>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.5rem, 4vw, 2.2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem", letterSpacing: "-0.02em" }}>
            <Bell size={26} color="var(--accent-electric)" style={{ filter: "drop-shadow(0 0 12px rgba(79,70,229,0.5))" }} /> Notifications
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.4rem", fontSize: "1rem" }}>Stay on top of your classes, assignments, and announcements.</p>
        </div>
        {visible.length > 0 && (
          <button onClick={handleMarkAllRead} className="btn-outline btn-sm" style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0, fontWeight: 700 }}>
            <CheckCircle size={16} /> Mark all as read
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}>
          <Loader2 className="animate-spin" size={32} />
        </div>
      ) : visible.length === 0 ? (
        <div style={{ background: "linear-gradient(145deg, var(--primary-card), rgba(0,0,0,0.2))", border: "1px dashed var(--primary-border)", borderRadius: "16px", padding: "4rem 2rem", textAlign: "center", color: "var(--text-muted)", boxShadow: "inset 0 2px 10px rgba(0,0,0,0.1)" }}>
          <div style={{ width: 80, height: 80, borderRadius: "50%", background: "var(--primary-dark)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem", boxShadow: "0 8px 16px rgba(0,0,0,0.2)" }}>
            <Bell size={36} style={{ color: "var(--text-muted)", opacity: 0.5 }} />
          </div>
          <p style={{ fontWeight: 800, color: "var(--text-main)", fontSize: "1.2rem", marginBottom: "0.4rem" }}>You&apos;re all caught up!</p>
          <p style={{ fontSize: "0.95rem" }}>No new notifications at the moment.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {visible.map((n, i) => (
            <div key={n.key} className="noti-card" style={{ animationDelay: `${i * 0.05}s`, background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "1.5rem", display: "flex", gap: "1.25rem", position: "relative", overflow: "hidden", flexWrap: "wrap" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "4px", background: n.type === 'success' ? 'var(--accent-green)' : n.type === 'warning' ? 'var(--accent-orange)' : n.type === 'announcement' ? 'var(--accent-electric)' : n.type === 'assignment' ? 'var(--accent-purple)' : n.type === 'certificate' ? 'var(--accent-gold)' : 'var(--accent-electric)' }}></div>
              
              <div style={{ width: "48px", height: "48px", borderRadius: "14px", background: getBg(n.type), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "inset 0 2px 6px rgba(255,255,255,0.1)" }}>
                {getIcon(n.type)}
              </div>
              
              <div style={{ flex: 1, minWidth: "200px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "var(--text-main)" }}>
                    {n.title}
                  </h3>
                  <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                    <span style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: 600 }}>{getTimeAgo(n.created_at)}</span>
                    <button onClick={() => dismiss(n)} className="dismiss-btn" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }} title="Dismiss">
                      <X size={18} />
                    </button>
                  </div>
                </div>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", lineHeight: 1.6, margin: 0 }}>{n.message}</p>
                <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
                  {n.link && (
                    <Link href={n.link} className="btn-outline btn-sm" style={{ fontWeight: 700, borderRadius: "8px" }}>View Details</Link>
                  )}
                  {n.is_announcement && (
                    <Link href="/dashboard/community" className="btn-outline btn-sm" style={{ fontWeight: 700, borderRadius: "8px" }}>View in Community</Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
