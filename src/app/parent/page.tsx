"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { User, Activity, BookOpen, CheckCircle, BarChart2, Star, Target, ArrowRight, Loader2, Link as LinkIcon, LogOut } from "lucide-react";
import Link from "next/link";

export default function ParentPortal() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [parentName, setParentName] = useState("");
  const [children, setChildren] = useState<any[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  
  // Data for active child
  const [assignments, setAssignments] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [schoolMap, setSchoolMap] = useState<Record<string, any>>({});
  
  const [linkEmail, setLinkEmail] = useState("");
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState("");

  const [mounted, setMounted] = useState(false);
  useEffect(() => { Promise.resolve().then(() => setMounted(true)); }, []);
  const formatDate = (dateStr: string | null | undefined) => mounted && dateStr ? new Date(dateStr).toLocaleDateString() : "";
  const formatDateVerbose = (dateStr: string | null | undefined) => mounted && dateStr ? new Date(dateStr).toLocaleDateString("default", { weekday: "long", month: "long", day: "numeric" }) : "";

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }
      setParentName(user.user_metadata?.full_name || "Parent");

      // Fetch linked children
      const { data: links } = await supabase.from("afterschool_parent_students").select("*").eq("parent_id", user.id);
      
      if (links && links.length > 0) {
        // Fetch student names from members table
        const childIds = links.map((l: any) => l.student_id);
        const { data: members } = await supabase.from("afterschool_members").select("student_id, student_name").in("student_id", childIds);
        
        // Deduplicate
        const uniqueChildren = new Map();
        members?.forEach((m: any) => {
          if (!uniqueChildren.has(m.student_id)) {
            uniqueChildren.set(m.student_id, { id: m.student_id, name: m.student_name });
          }
        });
        
        const childrenList = Array.from(uniqueChildren.values());
        setChildren(childrenList);
        if (childrenList.length > 0) setActiveChildId(childrenList[0].id);
      }
      
      setLoading(false);
    })();
  }, [router]);

  useEffect(() => {
    if (!activeChildId) return;
    (async () => {
      // Fetch data for the active child
      const [ { data: subs }, { data: att }, { data: memberships } ] = await Promise.all([
        supabase.from("afterschool_submissions").select("*, afterschool_assignments(*)").eq("student_id", activeChildId),
        supabase.from("afterschool_attendance").select("*").eq("student_id", activeChildId),
        supabase.from("afterschool_members").select("afterschool_id, afterschools(name)").eq("student_id", activeChildId)
      ]);

      const sm: Record<string, string> = {};
      memberships?.forEach((m: any) => {
        if (m.afterschools) sm[m.afterschool_id] = (m.afterschools as any).name;
      });
      setSchoolMap(sm);

      const allSubs = subs || [];
      setSubmissions(allSubs);
      setAssignments(allSubs.map((s: any) => s.afterschool_assignments).filter(Boolean));
      setAttendance(att || []);
    })();
  }, [activeChildId]);

  const handleLinkChild = async () => {
    if (!linkEmail.trim()) return;
    setLinking(true);
    setError("");
    
    // Call API to link student by email
    const { data: { session } } = await supabase.auth.getSession();
    try {
      const res = await fetch("/api/afterschool/link-parent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify({ studentEmail: linkEmail.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to link student");
      
      window.location.reload();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLinking(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8f9fc" }}><Loader2 className="animate-spin text-indigo-600" size={40} /></div>;

  const activeChild = children.find(c => c.id === activeChildId);
  const gradedSubs = submissions.filter(s => s.graded);
  const avgScore = gradedSubs.length > 0 ? Math.round(gradedSubs.reduce((a, b) => a + (b.score || 0), 0) / gradedSubs.length) : null;
  const presentDays = attendance.filter(a => a.status === "present").length;

  return (
    <div style={{ minHeight: "100vh", background: "#f8f9fc", fontFamily: "Inter, sans-serif" }}>
      <header style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "1rem 2rem", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "linear-gradient(135deg, #4f46e5, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "1.2rem" }}>P</div>
          <div>
            <h1 style={{ fontWeight: 900, color: "#111", margin: 0, fontSize: "1.1rem" }}>Parent Portal</h1>
            <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>Welcome, {parentName}</div>
          </div>
        </div>
        <button onClick={handleLogout} style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "none", border: "none", color: "#6b7280", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer" }}>
          <LogOut size={16} /> Sign Out
        </button>
      </header>

      <main style={{ maxWidth: "1000px", margin: "2rem auto", padding: "0 1.5rem" }}>
        
        {children.length === 0 ? (
          <div style={{ background: "#fff", borderRadius: "16px", padding: "3rem", textAlign: "center", border: "1px solid #e5e7eb", boxShadow: "0 4px 6px rgba(0,0,0,0.02)" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#eef2ff", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem", color: "#4f46e5" }}>
              <LinkIcon size={32} />
            </div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 900, color: "#111", marginBottom: "0.5rem" }}>Connect to your child</h2>
            <p style={{ color: "#6b7280", marginBottom: "2rem", maxWidth: "400px", margin: "0 auto 2rem" }}>Enter your child's email address that they use for their Afterschool account to view their progress, grades, and attendance.</p>
            
            <div style={{ maxWidth: "350px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <input 
                type="email" 
                placeholder="Student Email Address" 
                value={linkEmail}
                onChange={e => setLinkEmail(e.target.value)}
                style={{ width: "100%", padding: "0.85rem 1rem", borderRadius: "10px", border: "1px solid #d1d5db", fontSize: "0.95rem", outline: "none", boxSizing: "border-box" }}
              />
              {error && <div style={{ color: "#ef4444", fontSize: "0.85rem", fontWeight: 600 }}>{error}</div>}
              <button 
                onClick={handleLinkChild}
                disabled={linking || !linkEmail}
                style={{ width: "100%", padding: "0.85rem", background: "#4f46e5", color: "#fff", border: "none", borderRadius: "10px", fontWeight: 800, fontSize: "0.95rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}
              >
                {linking ? <Loader2 size={18} className="animate-spin" /> : <LinkIcon size={18} />} Link Student
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "250px 1fr", gap: "2rem" }}>
            
            {/* Sidebar: Children List */}
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <h3 style={{ fontSize: "0.8rem", fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>Your Children</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {children.map(c => (
                  <button 
                    key={c.id} 
                    onClick={() => setActiveChildId(c.id)}
                    style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.85rem", background: activeChildId === c.id ? "#fff" : "transparent", border: activeChildId === c.id ? "1px solid #4f46e5" : "1px solid transparent", borderRadius: "12px", cursor: "pointer", textAlign: "left", boxShadow: activeChildId === c.id ? "0 4px 12px rgba(79, 70, 229, 0.1)" : "none", transition: "all 0.2s" }}
                  >
                    <div style={{ width: 36, height: 36, borderRadius: "50%", background: activeChildId === c.id ? "#eef2ff" : "#f3f4f6", color: activeChildId === c.id ? "#4f46e5" : "#6b7280", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "0.9rem" }}>
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ fontWeight: 800, color: activeChildId === c.id ? "#111" : "#4b5563", fontSize: "0.95rem" }}>{c.name}</div>
                  </button>
                ))}
              </div>

              <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px solid #e5e7eb" }}>
                <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#4b5563", marginBottom: "0.75rem" }}>Add another child</div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input 
                    type="email" 
                    placeholder="Email" 
                    value={linkEmail}
                    onChange={e => setLinkEmail(e.target.value)}
                    style={{ flex: 1, padding: "0.5rem", borderRadius: "8px", border: "1px solid #d1d5db", fontSize: "0.85rem", width: "100%" }}
                  />
                  <button onClick={handleLinkChild} disabled={linking} style={{ padding: "0.5rem", background: "#111", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer" }}><Plus size={16} /></button>
                </div>
                {error && <div style={{ color: "#ef4444", fontSize: "0.75rem", marginTop: "0.5rem" }}>{error}</div>}
              </div>
            </div>

            {/* Main Content: Child Stats */}
            {activeChild && (
              <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
                
                {/* Stats Header */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
                  <div style={{ background: "#fff", borderRadius: "14px", padding: "1.5rem", border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "10px", background: "#eef2ff", color: "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center" }}><BarChart2 size={18} /></div>
                      <div style={{ fontWeight: 700, color: "#6b7280", fontSize: "0.85rem" }}>Overall Average</div>
                    </div>
                    <div style={{ fontSize: "2rem", fontWeight: 900, color: avgScore ? (avgScore >= 70 ? "#10b981" : "#ef4444") : "#111" }}>{avgScore ? `${avgScore}%` : "—"}</div>
                    <div style={{ fontSize: "0.8rem", color: "#9ca3af", marginTop: "0.25rem" }}>Across {gradedSubs.length} graded tasks</div>
                  </div>

                  <div style={{ background: "#fff", borderRadius: "14px", padding: "1.5rem", border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "10px", background: "#fef3c7", color: "#d97706", display: "flex", alignItems: "center", justifyContent: "center" }}><BookOpen size={18} /></div>
                      <div style={{ fontWeight: 700, color: "#6b7280", fontSize: "0.85rem" }}>Work Submitted</div>
                    </div>
                    <div style={{ fontSize: "2rem", fontWeight: 900, color: "#111" }}>{submissions.length}</div>
                    <div style={{ fontSize: "0.8rem", color: "#9ca3af", marginTop: "0.25rem" }}>Total assignments turned in</div>
                  </div>

                  <div style={{ background: "#fff", borderRadius: "14px", padding: "1.5rem", border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "10px", background: "#d1fae5", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center" }}><CheckCircle size={18} /></div>
                      <div style={{ fontWeight: 700, color: "#6b7280", fontSize: "0.85rem" }}>Days Present</div>
                    </div>
                    <div style={{ fontSize: "2rem", fontWeight: 900, color: "#111" }}>{presentDays}</div>
                    <div style={{ fontSize: "0.8rem", color: "#9ca3af", marginTop: "0.25rem" }}>Recorded by instructors</div>
                  </div>
                </div>

                {/* Assignments List */}
                <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid #e5e7eb", overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                  <div style={{ padding: "1.5rem", borderBottom: "1px solid #f3f4f6", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={{ fontSize: "1.15rem", fontWeight: 900, color: "#111", margin: 0 }}>Recent Assignments</h2>
                  </div>
                  {submissions.length === 0 ? (
                    <div style={{ padding: "3rem", textAlign: "center", color: "#9ca3af" }}>No assignments completed yet.</div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                      <thead>
                        <tr style={{ background: "#f9fafb" }}>
                          <th style={{ padding: "0.75rem 1.5rem", fontSize: "0.75rem", fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>Assignment</th>
                          <th style={{ padding: "0.75rem 1.5rem", fontSize: "0.75rem", fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>Class</th>
                          <th style={{ padding: "0.75rem 1.5rem", fontSize: "0.75rem", fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>Submitted</th>
                          <th style={{ padding: "0.75rem 1.5rem", fontSize: "0.75rem", fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>Score</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...submissions].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 10).map(s => (
                          <tr key={s.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                            <td style={{ padding: "1rem 1.5rem", fontWeight: 700, color: "#111", fontSize: "0.9rem" }}>{s.afterschool_assignments?.title || "Unknown Assignment"}</td>
                            <td style={{ padding: "1rem 1.5rem", color: "#6b7280", fontSize: "0.85rem" }}>{schoolMap[s.afterschool_id] || "Class"}</td>
                            <td style={{ padding: "1rem 1.5rem", color: "#6b7280", fontSize: "0.85rem" }}>{formatDate(s.created_at)}</td>
                            <td style={{ padding: "1rem 1.5rem" }}>
                              {s.graded ? (
                                <span style={{ fontWeight: 800, color: s.score >= 70 ? "#10b981" : "#ef4444" }}>{s.score}%</span>
                              ) : (
                                <span style={{ fontSize: "0.8rem", color: "#f59e0b", fontWeight: 700 }}>Pending Grade</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Attendance List */}
                <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid #e5e7eb", overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                  <div style={{ padding: "1.5rem", borderBottom: "1px solid #f3f4f6" }}>
                    <h2 style={{ fontSize: "1.15rem", fontWeight: 900, color: "#111", margin: 0 }}>Attendance Records</h2>
                  </div>
                  {attendance.length === 0 ? (
                    <div style={{ padding: "3rem", textAlign: "center", color: "#9ca3af" }}>No attendance recorded.</div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      {[...attendance].sort((a, b) => new Date(b.marked_at).getTime() - new Date(a.marked_at).getTime()).slice(0, 5).map(att => (
                        <div key={att.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 1.5rem", borderBottom: "1px solid #f3f4f6" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                            <div style={{ width: 8, height: 8, borderRadius: "50%", background: att.status === "present" ? "#10b981" : att.status === "absent" ? "#ef4444" : "#f59e0b" }} />
                            <div>
                              <div style={{ fontWeight: 700, color: "#111", fontSize: "0.9rem" }}>{formatDateVerbose(att.marked_at)}</div>
                              <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{schoolMap[att.afterschool_id] || "Class"}</div>
                            </div>
                          </div>
                          <span style={{ fontSize: "0.75rem", fontWeight: 800, background: att.status === "present" ? "#d1fae5" : att.status === "absent" ? "#fee2e2" : "#fef3c7", color: att.status === "present" ? "#065f46" : att.status === "absent" ? "#991b1b" : "#92400e", padding: "0.25rem 0.75rem", borderRadius: "999px", textTransform: "capitalize" }}>{att.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// Ensure Plus is imported by either adding it to the lucid-react import at top or defining a quick fallback if missing
const Plus = ({ size = 24, color = "currentColor", ...props }: any) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  </svg>
);
