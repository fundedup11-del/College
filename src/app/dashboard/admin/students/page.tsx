"use client";

import React, { useState, useEffect } from "react";
import { Search, MessageCircle, Mail, CheckCircle, MoreVertical, TrendingUp, BookOpen, Award, Users, Plus, X, Send, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface Student {
  id: string;
  name: string;
  email: string;
  enrolled: string;
  progress: number;
  status: string;
  lastActive: string;
}

export default function AdminStudentsPage() {
  const [activeTab, setActiveTab] = useState<"students" | "analytics" | "announcements">("students");
  const [searchQuery, setSearchQuery] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState<{ name: string; email: string } | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("student");
  const [messageText, setMessageText] = useState("");
  const [annSubject, setAnnSubject] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annAudience, setAnnAudience] = useState("All Enrolled Students");
  const [annEmailCopy, setAnnEmailCopy] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [recentAnnouncements, setRecentAnnouncements] = useState<{title: string; date: string; audience: string}[]>([]);
  const [certCount, setCertCount] = useState(0);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  useEffect(() => {
    async function fetchStudents() {
      setLoading(true);
      setLoadError(null);
      try {
        // Use service-role API route to bypass RLS
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token || "";

        const res = await fetch("/api/admin/students", {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.ok) {
          const json = await res.json();
          const apiStudents = json.students || [];

          const rows: Student[] = apiStudents.map((u: any) => {
            const name = u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email?.split("@")[0] || "Unknown";
            const progress = u.progress || 0;
            const lastAccessed = u.lastAccessed;

            let lastActive = "Never";
            if (lastAccessed) {
              const diff = Date.now() - new Date(lastAccessed).getTime();
              const mins = Math.floor(diff / 60000);
              if (mins < 60) lastActive = `${mins}m ago`;
              else if (mins < 1440) lastActive = `${Math.floor(mins / 60)}h ago`;
              else lastActive = `${Math.floor(mins / 1440)}d ago`;
            }

            let status = u.status || "Active";
            if (progress === 100) status = "Completed";
            else if (progress >= 70) status = "Excelling";
            else if (!lastAccessed) status = "Inactive";

            const enrolledDate = u.enrolled_at
              ? new Date(u.enrolled_at).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" })
              : "N/A";
            return { id: u.id, name, email: u.email, enrolled: enrolledDate, progress, status, lastActive };
          });

          setStudents(rows);
        } else {
          // Fallback: direct query if API not available
          let { data: users } = await supabase
            .from("students")
            .select("id, email, full_name, first_name, last_name, enrolled_at, status");
          if (!users || users.length === 0) {
            const { data: profileUsers } = await supabase
              .from("profiles")
              .select("id, email, full_name, first_name, last_name, created_at, status");
            users = (profileUsers || []).map((p: any) => ({ ...p, enrolled_at: p.created_at }));
          }
          const rows: Student[] = (users || []).map((u: any) => ({
            id: u.id,
            name: u.full_name || u.email?.split("@")[0] || "Unknown",
            email: u.email,
            enrolled: u.enrolled_at ? new Date(u.enrolled_at).toLocaleDateString("en-GB") : "N/A",
            progress: 0,
            status: u.status || "Active",
            lastActive: "Never"
          }));
          setStudents(rows);
        }

        // Fetch announcements
        const { data: annData } = await supabase
          .from("messages")
          .select("id, content, created_at, sender_name")
          .eq("room", "announcements")
          .order("created_at", { ascending: false })
          .limit(10);
        if (annData && annData.length > 0) {
          setRecentAnnouncements(annData.map((a: any) => ({
            title: a.content.length > 70 ? a.content.substring(0, 70) + "..." : a.content,
            date: new Date(a.created_at).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }),
            audience: "All Students"
          })));
        } else {
          setRecentAnnouncements([]);
        }

        const { count: cCount } = await supabase.from("certificates").select("*", { count: "exact", head: true });
        setCertCount(cCount || 0);
      } catch (err) {
        console.error("Failed to fetch students:", err);
        setStudents([]);
        setLoadError(
          err instanceof Error ? err.message : "Failed to load students. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }
    fetchStudents();
  }, []);

  const filtered = students.filter(s =>
    !searchQuery ||
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSendMessage = async () => {
    if (!showMessageModal || !messageText.trim()) return;
    setIsSending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("messages").insert({
        sender_id: user?.id,
        sender_name: "Tomorrow Skills Admin",
        sender_role: "admin",
        content: `[To: ${showMessageModal.name}] ${messageText}`,
        room: "general",
      });
      if (error) throw error;
      showToast(`Message sent to ${showMessageModal.name}`);
      setMessageText("");
      setShowMessageModal(null);
    } catch (err: any) {
      showToast(`Failed to send: ${err.message}`);
    }
    setIsSending(false);
  };

  const handleSendAnnouncement = async () => {
    if (!annMessage.trim()) { showToast("Please write a message."); return; }
    setIsSending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("messages").insert({
        sender_id: user?.id,
        sender_name: "Tomorrow Skills Admin",
        sender_role: "admin",
        content: `${annSubject ? annSubject + ": " : ""}${annMessage}`,
        room: "announcements",
      });
      if (error) throw error;
      showToast(`Announcement sent to ${annAudience}!`);
      setAnnSubject(""); setAnnMessage("");
    } catch (err: any) {
      showToast(`Failed: ${err.message}`);
    }
    setIsSending(false);
  };

  const handleInvite = async () => {
    if (!inviteEmail) return;
    setIsSending(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: inviteEmail,
        password: Math.random().toString(36).slice(-10) + "A1!",
        options: { data: { role: inviteRole } }
      });
      if (error) throw error;
      showToast(`Invite sent to ${inviteEmail} as ${inviteRole}. They will receive an email to set their password.`);
      setShowInviteModal(false);
      setInviteEmail("");
    } catch (err: any) {
      showToast(`Failed: ${err.message}`);
    }
    setIsSending(false);
  };

  const inp: React.CSSProperties = {
    width: "100%", padding: "0.7rem 0.9rem",
    background: "var(--primary-dark)", border: "1px solid var(--primary-border)",
    borderRadius: "8px", color: "var(--text-main)", fontSize: "0.9rem",
    outline: "none", boxSizing: "border-box",
  };

  const statusColor = (s: string) => {
    if (s === "Active" || s === "Excelling") return "badge-green";
    if (s === "Completed") return "badge-blue";
    if (s === "Inactive") return "badge-red";
    return "badge-outline";
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }} onClick={() => setShowMoreMenu(null)}>
      {toast && (
        <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "340px" }}>
          {toast}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Users size={26} color="var(--accent-electric)" /> Student Management
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", fontSize: "0.9rem" }}>Manage students, view performance analytics, and send announcements.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowInviteModal(true)} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Plus size={16} /> Invite Student
        </button>
      </div>

      <div style={{ display: "flex", gap: "0.25rem", marginBottom: "1.5rem", borderBottom: "1px solid var(--primary-border)", overflowX: "auto" }}>
        {(["students", "analytics", "announcements"] as const).map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{ padding: "0.6rem 1.1rem", background: activeTab === t ? "var(--accent-electric-dim)" : "transparent", color: activeTab === t ? "var(--accent-electric)" : "var(--text-muted)", border: "none", borderRadius: "8px 8px 0 0", fontWeight: 700, cursor: "pointer", fontSize: "0.88rem", whiteSpace: "nowrap", borderBottom: activeTab === t ? "2px solid var(--accent-electric)" : "2px solid transparent", textTransform: "capitalize", transition: "all 0.2s" }}>
            {t}{t === "students" && !loading ? ` (${students.length})` : ""}
          </button>
        ))}
      </div>

      {/* Students Tab */}
      {activeTab === "students" && (
        <div>
          <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
            <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
              <Search size={16} style={{ position: "absolute", left: "0.9rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} type="text" placeholder="Search by name or email..."
                style={{ width: "100%", padding: "0.7rem 1rem 0.7rem 2.4rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontSize: "0.9rem", outline: "none", boxSizing: "border-box" }} />
            </div>
          </div>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}>
              <Loader2 size={36} className="animate-spin" />
            </div>
          ) : loadError ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--accent-red)" }}>
              <h3 style={{ color: "var(--accent-red)", marginBottom: "0.5rem" }}>Couldn&apos;t load students</h3>
              <p style={{ marginBottom: "1rem" }}>{loadError}</p>
              <button className="btn-outline btn-sm" onClick={() => window.location.reload()}>Retry</button>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
              <Users size={48} style={{ margin: "0 auto 1rem", opacity: 0.3, display: "block" }} />
              <h3 style={{ color: "var(--text-main)", marginBottom: "0.5rem" }}>{searchQuery ? "No students match your search." : "No students registered yet."}</h3>
              <p>Use the "Invite Student" button to add your first student.</p>
            </div>
          ) : (
            <div style={{ background: "var(--primary-card)", borderRadius: "10px", overflowX: "auto", border: "1px solid var(--primary-border)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: "650px" }}>
                <thead>
                  <tr style={{ background: "rgba(0,0,0,0.02)", color: "var(--text-muted)", fontSize: "0.76rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {["Student", "Enrolled", "Progress", "Last Active", "Status", "Actions"].map(h => <th key={h} style={{ padding: "0.9rem 1.25rem" }}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} style={{ borderTop: "1px solid var(--primary-border)", fontSize: "0.9rem" }}>
                      <td style={{ padding: "0.9rem 1.25rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1rem", flexShrink: 0 }}>
                            {s.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{s.name}</div>
                            <div style={{ color: "var(--text-muted)", fontSize: "0.76rem" }}>{s.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-muted)", fontSize: "0.83rem" }}>{s.enrolled}</td>
                      <td style={{ padding: "0.9rem 1.25rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <div className="progress-bar" style={{ width: "70px" }}><div className="progress-fill" style={{ width: `${s.progress}%` }} /></div>
                          <span style={{ fontSize: "0.82rem", color: "var(--accent-electric)", fontWeight: 700 }}>{s.progress}%</span>
                        </div>
                      </td>
                      <td style={{ padding: "0.9rem 1.25rem", color: "var(--text-muted)", fontSize: "0.82rem" }}>{s.lastActive}</td>
                      <td style={{ padding: "0.9rem 1.25rem" }}>
                        <span className={`badge ${statusColor(s.status)}`}>{s.status}</span>
                      </td>
                      <td style={{ padding: "0.9rem 1.25rem" }}>
                        <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                          <button className="btn-ghost btn-sm" title="Message student" onClick={e => { e.stopPropagation(); setShowMessageModal({ name: s.name, email: s.email }); }}>
                            <MessageCircle size={15} />
                          </button>
                          <div style={{ position: "relative" }}>
                            <button className="btn-ghost btn-sm" title="More actions" onClick={e => { e.stopPropagation(); setShowMoreMenu(showMoreMenu === s.id ? null : s.id); }}>
                              <MoreVertical size={15} />
                            </button>
                            {showMoreMenu === s.id && (
                              <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 50, minWidth: "160px", overflow: "hidden" }} onClick={e => e.stopPropagation()}>
                                {[
                                  { label: "Send Reminder", action: async () => {
                                    const { error } = await supabase.from("notifications").insert({
                                      user_id: s.id,
                                      title: "Reminder from Admin",
                                      message: "You have been reminded by an administrator to continue your learning journey on Tomorrow Skills.",
                                      type: "info"
                                    });
                                    if (!error) showToast(`Reminder sent to ${s.name}`);
                                    else showToast("Failed to send reminder.");
                                  }},
                                  { label: "Offer Support", action: async () => {
                                    await supabase.from("notifications").insert({
                                      user_id: s.id,
                                      title: "Support Offer from Admin",
                                      message: "An administrator has reached out to offer support. Please check your messages or contact us at support@tomorrowskills.co.za.",
                                      type: "info"
                                    });
                                    showToast(`Support notification sent to ${s.name}`);
                                  }},
                                  { label: "Export Data", action: () => {
                                    const csv = `Name,Email,Enrolled,Progress,Status\n${s.name},${s.email},${s.enrolled},${s.progress}%,${s.status}`;
                                    const blob = new Blob([csv], { type: "text/csv" });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement("a");
                                    a.href = url; a.download = `${s.name.replace(/ /g,"_")}_data.csv`; a.click();
                                    URL.revokeObjectURL(url);
                                    showToast(`Exporting data for ${s.name}...`);
                                  }},
                                  { label: "Make Instructor", action: async () => {
                                    const { error } = await supabase.from("students").update({ role: "instructor" }).eq("id", s.id);
                                    if (!error) showToast(`${s.name} is now an Instructor.`);
                                    else showToast("Failed: " + error.message);
                                  }},
                                  { label: "Make Admin", action: async () => {
                                    const { error } = await supabase.from("students").update({ role: "admin" }).eq("id", s.id);
                                    if (!error) showToast(`${s.name} is now an Admin.`);
                                    else showToast("Failed: " + error.message);
                                  }},
                                  { label: "Suspend", action: async () => {
                                    const { error } = await supabase.from("students").update({ status: "suspended" }).eq("id", s.id);
                                    if (!error) {
                                      setStudents(prev => prev.map(st => st.id === s.id ? {...st, status: "Inactive"} : st));
                                      showToast(`${s.name} has been suspended.`);
                                    } else {
                                      showToast("Failed to suspend: " + error.message);
                                    }
                                  }, red: true },
                                ].map(opt => (
                                  <button key={opt.label} onClick={() => { opt.action(); setShowMoreMenu(null); }}
                                    style={{ display: "block", width: "100%", padding: "0.65rem 1rem", textAlign: "left", background: "transparent", color: opt.red ? "var(--accent-red)" : "var(--text-main)", border: "none", cursor: "pointer", fontSize: "0.85rem", fontWeight: opt.red ? 700 : 400, borderTop: opt.label === "Suspend" ? "1px solid var(--primary-border)" : "none" }}>
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === "analytics" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem", marginBottom: "2rem" }}>
            {[
              { icon: <TrendingUp size={22} />, label: "Total Students", value: loading ? "..." : students.length.toString(), color: "var(--accent-electric)" },
              { icon: <CheckCircle size={22} />, label: "Active Students", value: loading ? "..." : students.filter(s => s.status === "Active" || s.status === "Excelling").length.toString(), color: "var(--accent-green)" },
              { icon: <BookOpen size={22} />, label: "Avg. Progress", value: loading ? "..." : (students.length ? Math.round(students.reduce((a, s) => a + s.progress, 0) / students.length) + "%" : "0%"), color: "var(--accent-purple)" },
              { icon: <Award size={22} />, label: "Certificates Issued", value: loading ? "..." : certCount.toString(), color: "var(--accent-gold)" },
            ].map((s, i) => (
              <div key={i} style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "1.25rem", border: "1px solid var(--primary-border)", display: "flex", alignItems: "center", gap: "1rem" }}>
                <div style={{ background: "rgba(0,0,0,0.05)", padding: "0.9rem", borderRadius: "12px", color: s.color }}>{s.icon}</div>
                <div>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.15rem" }}>{s.label}</div>
                  <div style={{ fontSize: "1.6rem", fontWeight: 900, color: "var(--text-main)" }}>{s.value}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem" }}>
            <div style={{ background: "var(--primary-card)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
              <h3 style={{ color: "var(--text-main)", marginBottom: "1rem", fontWeight: 800 }}>Progress Distribution</h3>
              {[
                { label: "Completed (100%)", count: students.filter(s => s.progress === 100).length },
                { label: "Excelling (70–99%)", count: students.filter(s => s.progress >= 70 && s.progress < 100).length },
                { label: "In Progress (30–69%)", count: students.filter(s => s.progress >= 30 && s.progress < 70).length },
                { label: "Just Started (< 30%)", count: students.filter(s => s.progress < 30 && s.progress > 0).length },
                { label: "Not Started (0%)", count: students.filter(s => s.progress === 0).length },
              ].map((m, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--primary-border)", paddingBottom: "0.6rem", marginBottom: "0.6rem" }}>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>{m.label}</span>
                  <span style={{ color: "var(--accent-electric)", fontWeight: 700, fontSize: "0.88rem" }}>{m.count} students</span>
                </div>
              ))}
            </div>
            <div style={{ background: "var(--primary-card)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
              <h3 style={{ color: "var(--text-main)", marginBottom: "1rem", fontWeight: 800 }}>Students At Risk</h3>
              {students.filter(s => s.status === "Inactive" || s.progress < 30).slice(0, 5).map((s, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--primary-border)", paddingBottom: "0.6rem", marginBottom: "0.6rem", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div>
                    <div style={{ color: "var(--text-main)", fontWeight: 600, fontSize: "0.88rem" }}>{s.name}</div>
                    <div style={{ color: "var(--accent-red)", fontSize: "0.78rem" }}>{s.status === "Inactive" ? "Inactive" : `Only ${s.progress}% progress`}</div>
                  </div>
                  <button className="btn-outline btn-sm" onClick={() => { setShowMessageModal({ name: s.name, email: s.email }); }}>Message</button>
                </div>
              ))}
              {students.filter(s => s.status === "Inactive" || s.progress < 30).length === 0 && (
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>No at-risk students found. Great work! 🎉</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Announcements Tab */}
      {activeTab === "announcements" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "2rem" }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Send New Announcement</h2>
            <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "1.5rem", border: "1px solid var(--primary-border)", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Target Audience</label>
                <select value={annAudience} onChange={e => setAnnAudience(e.target.value)} style={inp}>
                  <option>All Enrolled Students</option>
                  <option>Level 1 Students</option>
                  <option>Inactive Students</option>
                  <option>All Instructors</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Subject</label>
                <input value={annSubject} onChange={e => setAnnSubject(e.target.value)} type="text" placeholder="e.g. Important Update: Midterm Exam Schedule" style={inp} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Message</label>
                <textarea value={annMessage} onChange={e => setAnnMessage(e.target.value)} rows={5} placeholder="Write your announcement here..." style={{ ...inp, resize: "vertical" }} />
              </div>
              <label style={{ display: "flex", gap: "0.5rem", alignItems: "center", cursor: "pointer", color: "var(--text-secondary)", fontSize: "0.88rem" }}>
                <input type="checkbox" checked={annEmailCopy} onChange={e => setAnnEmailCopy(e.target.checked)} />
                Also post to Community announcements channel
              </label>
              <button className="btn-primary" onClick={handleSendAnnouncement} disabled={isSending} style={{ justifyContent: "center", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Mail size={16} /> {isSending ? "Sending..." : "Send Announcement"}
              </button>
            </div>
          </div>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Recent Announcements</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {recentAnnouncements.length === 0 ? (
                <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
                  <p style={{ fontSize: "0.9rem" }}>No announcements sent yet. Use the form to send your first one.</p>
                </div>
              ) : recentAnnouncements.map((a, i) => (
                <div key={i} style={{ background: "var(--primary-card)", padding: "1.1rem 1.25rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem", flexWrap: "wrap", gap: "0.25rem" }}>
                    <h4 style={{ color: "var(--text-main)", fontSize: "0.95rem", fontWeight: 700 }}>{a.title}</h4>
                    <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>{a.date}</span>
                  </div>
                  <div style={{ color: "var(--accent-electric)", fontSize: "0.8rem", fontWeight: 600 }}>Sent to: {a.audience}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowInviteModal(false)}>
          <div style={{ background: "var(--primary-card)", borderRadius: "16px", padding: "2rem", maxWidth: "440px", width: "100%", boxShadow: "0 24px 48px rgba(0,0,0,0.2)", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Invite New User</h2>
              <button onClick={() => setShowInviteModal(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Email Address</label>
                <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} type="email" placeholder="student@example.com" style={inp} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.4rem" }}>Role</label>
                <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} style={inp}>
                  <option value="student">Student</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>A Supabase account will be created. The user will receive a verification email to set their password.</p>
            </div>
            <div style={{ display: "flex", gap: "1rem", marginTop: "1.75rem" }}>
              <button className="btn-outline" onClick={() => setShowInviteModal(false)} style={{ flex: 1, justifyContent: "center" }}>Cancel</button>
              <button className="btn-primary" onClick={handleInvite} disabled={!inviteEmail || isSending} style={{ flex: 2, justifyContent: "center", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Send size={14} /> {isSending ? "Inviting..." : "Send Invite"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Modal */}
      {showMessageModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowMessageModal(null)}>
          <div style={{ background: "var(--primary-card)", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "100%", boxShadow: "0 24px 48px rgba(0,0,0,0.2)", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Message {showMessageModal.name}</h2>
              <button onClick={() => setShowMessageModal(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <p style={{ fontSize: "0.83rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>Message will be posted in the General channel.</p>
            <textarea value={messageText} onChange={e => setMessageText(e.target.value)} rows={5} placeholder={`Write a message to ${showMessageModal.name}...`} style={{ ...inp, resize: "vertical" }} />
            <div style={{ display: "flex", gap: "1rem", marginTop: "1.25rem" }}>
              <button className="btn-outline" onClick={() => setShowMessageModal(null)} style={{ flex: 1, justifyContent: "center" }}>Cancel</button>
              <button className="btn-primary" onClick={handleSendMessage} disabled={isSending || !messageText.trim()} style={{ flex: 2, justifyContent: "center", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Send size={14} /> {isSending ? "Sending..." : "Send Message"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
