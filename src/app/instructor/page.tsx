"use client";

import React, { useState, useEffect, useRef } from "react";
import { Users, BookOpen, Star, TrendingUp, Clock, Video, FileText, UploadCloud, BarChart2, Loader2, Sparkles } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useCourses } from "@/context/CourseContext";

export default function InstructorDashboard() {
  const [toast, setToast] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [userName, setUserName] = useState("Instructor");
  const [statsLoading, setStatsLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const { courses } = useCourses();

  // AI Quiz Generator
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiCourseId, setAiCourseId] = useState("");
  const [aiModuleId, setAiModuleId] = useState("");
  const [aiTopic, setAiTopic] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);

  const handleGenerateQuiz = async () => {
    if (!aiModuleId || !aiTopic.trim()) {
      showToast("Please select a course module and enter a topic.");
      return;
    }
    setAiGenerating(true);
    try {
      const res = await fetch("/api/ai/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId: aiModuleId, topic: aiTopic, count: 5 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate quiz");
      showToast("🪄 AI quiz generated successfully! Students can now take it.");
      setShowAiModal(false);
      setAiTopic("");
      setAiModuleId("");
      setAiCourseId("");
    } catch (err: any) {
      showToast(err.message);
    }
    setAiGenerating(false);
  };

  const [liveStats, setLiveStats] = useState({
    totalStudents: 0,
    avgRating: 0,
    pendingAssignments: 0,
  });

  const [recentSubmissions, setRecentSubmissions] = useState<Array<{
    student: string; assignment: string; time: string; status: string;
  }>>([]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  useEffect(() => {
    async function loadData() {
      setStatsLoading(true);
      try {
        // Get current user name
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const name = user.user_metadata?.full_name || user.email?.split("@")[0] || "Instructor";
          setUserName(name);
        }

        // Total students
        const { count: studentCount } = await supabase
          .from("students")
          .select("id", { count: "exact", head: true });

        // Avg rating from courses
        const avgRating = courses.length
          ? parseFloat((courses.reduce((a, c) => a + (c.rating || 0), 0) / courses.length).toFixed(1))
          : 0;

        // Pending assignments (submissions not yet graded)
        const { count: pendingCount } = await supabase
          .from("submissions")
          .select("id", { count: "exact", head: true })
          .eq("graded", false);

        setLiveStats({
          totalStudents: studentCount || 0,
          avgRating,
          pendingAssignments: pendingCount || 0,
        });

        // Recent submissions
        const { data: subs } = await supabase
          .from("submissions")
          .select("id, student, assignment, created_at, graded")
          .order("created_at", { ascending: false })
          .limit(5);

        if (subs && subs.length > 0) {
          setRecentSubmissions(subs.map((s: any) => {
            const diff = Date.now() - new Date(s.created_at || new Date()).getTime();
            const mins = Math.max(1, Math.floor(diff / 60000));
            let time = mins < 60 ? `${mins}m ago` : mins < 1440 ? `${Math.floor(mins / 60)}h ago` : `${Math.floor(mins / 1440)}d ago`;
            return {
              student: s.student || "Student",
              assignment: s.assignment || "Assignment",
              time,
              status: s.graded ? "graded" : "pending",
            };
          }));
        } else {
          setRecentSubmissions([]);
        }
      } catch (err) {
        console.error("Failed to load instructor stats:", err);
        setRecentSubmissions([]);
      } finally {
        setStatsLoading(false);
      }
    }
    loadData();
  }, [courses]);

  const stats = [
    { label: "Active Students", value: statsLoading ? "..." : liveStats.totalStudents.toLocaleString(), change: liveStats.totalStudents > 0 ? "enrolled" : "none yet", icon: <Users size={20} />, color: "var(--accent-electric)" },
    { label: "Avg Course Rating", value: statsLoading ? "..." : `${liveStats.avgRating}/5`, change: "live", icon: <Star size={20} />, color: "var(--accent-gold)" },
    { label: "Assignments to Grade", value: statsLoading ? "..." : liveStats.pendingAssignments.toString(), change: liveStats.pendingAssignments > 0 ? `${liveStats.pendingAssignments} pending` : "All clear", icon: <FileText size={20} />, color: "var(--accent-red)" },
    { label: "Courses Published", value: courses.length.toString(), change: `${courses.length} active`, icon: <BookOpen size={20} />, color: "var(--accent-green)" },
  ];

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 3000, fontWeight: 500, fontSize: "0.9rem", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>{toast}</div>
      )}

      {/* AI Quiz Generator Modal */}
      {showAiModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowAiModal(false)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "100%", border: "1px solid rgba(236, 72, 153, 0.3)", boxShadow: "0 20px 40px rgba(0,0,0,0.4)" }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Sparkles color="#ec4899" /> AI Quiz Generator
            </h2>
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1.5rem", lineHeight: 1.5 }}>
              Select a course and module, enter the topic, and Gemini AI will instantly generate 5 professional multiple-choice questions.
            </p>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label className="form-label">Course</label>
              <select className="form-input" value={aiCourseId} onChange={e => { setAiCourseId(e.target.value); setAiModuleId(""); }}>
                <option value="">-- Select a Course --</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            {aiCourseId && (() => {
              const selectedCourse = courses.find(c => c.id === aiCourseId);
              const allModules = selectedCourse?.levels?.flatMap((l: any) => l.modules || []) || [];
              return allModules.length > 0 ? (
                <div className="form-group" style={{ marginBottom: "1rem" }}>
                  <label className="form-label">Module</label>
                  <select className="form-input" value={aiModuleId} onChange={e => setAiModuleId(e.target.value)}>
                    <option value="">-- Select a Module --</option>
                    {allModules.map((m: any) => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                </div>
              ) : (
                <p style={{ color: "var(--accent-orange)", fontSize: "0.85rem", marginBottom: "1rem" }}>⚠️ This course has no modules yet. Please add modules in the Course Builder first.</p>
              );
            })()}
            <div className="form-group" style={{ marginBottom: "1.5rem" }}>
              <label className="form-label">Quiz Topic</label>
              <input type="text" className="form-input" placeholder="e.g., React Hooks, Financial Ratios, Networking Basics..." value={aiTopic} onChange={e => setAiTopic(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setShowAiModal(false)} disabled={aiGenerating}>Cancel</button>
              <button
                className="btn-primary"
                style={{ flex: 1, background: "linear-gradient(135deg, #4f46e5, #ec4899)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}
                onClick={handleGenerateQuiz}
                disabled={aiGenerating || !aiModuleId || !aiTopic.trim()}
              >
                {aiGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                {aiGenerating ? "Generating..." : "Generate Quiz"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Session Modal */}
      {showLiveModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowLiveModal(false)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "100%", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "1.5rem" }}>🎥 Start Live Session</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ textAlign: "center", textDecoration: "none", display: "block", padding: "0.85rem" }} onClick={() => { setShowLiveModal(false); showToast("Opening Google Meet..."); }}>Open Google Meet</a>
              <a href="https://zoom.us/start/videomeeting" target="_blank" rel="noopener noreferrer" className="btn-outline" style={{ textAlign: "center", textDecoration: "none", display: "block", padding: "0.85rem" }} onClick={() => { setShowLiveModal(false); showToast("Opening Zoom..."); }}>Open Zoom</a>
              <button className="btn-ghost" onClick={() => setShowLiveModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Lecture Modal */}
      {showUploadModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowUploadModal(false)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "480px", width: "100%", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "1.5rem" }}>📤 Upload Lecture</h2>
            <div
              style={{ border: "2px dashed var(--accent-electric)", borderRadius: "12px", padding: "2.5rem", textAlign: "center", cursor: "pointer", color: "var(--text-muted)" }}
              onClick={() => fileRef.current?.click()}
            >
              <UploadCloud size={36} style={{ margin: "0 auto 0.75rem", color: "var(--accent-electric)", display: "block" }} />
              {uploadFile ? <p style={{ color: "var(--accent-green)", fontWeight: 700 }}>✅ {uploadFile.name}</p> : <p>Click to select a video or PDF file</p>}
              <input ref={fileRef} type="file" accept="video/*,.pdf" style={{ display: "none" }} onChange={e => setUploadFile(e.target.files?.[0] || null)} />
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.25rem" }}>
              <button className="btn-outline" style={{ flex: 1 }} onClick={() => setShowUploadModal(false)}>Cancel</button>
              <button className="btn-primary" style={{ flex: 1 }} onClick={async () => {
                if (uploadFile) {
                  try {
                    showToast(`Uploading ${uploadFile.name}...`);
                    const fileExt = uploadFile.name.split('.').pop();
                    const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
                    const filePath = `lectures/${fileName}`;
                    
                    const { error } = await supabase.storage.from('course_assets').upload(filePath, uploadFile);
                    if (error) throw error;
                    
                    const { data } = supabase.storage.from('course_assets').getPublicUrl(filePath);
                    navigator.clipboard.writeText(data.publicUrl);
                    showToast(`✅ Uploaded! URL copied to clipboard.`);
                    setShowUploadModal(false);
                    setUploadFile(null);
                  } catch (err: any) {
                    showToast(`Upload failed: ${err.message}. Please create course_assets bucket.`);
                  }
                } else {
                  showToast("Please select a file first.");
                }
              }}>
                {uploadFile ? "Upload File" : "Select File"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.25rem" }}>
            Welcome back, {userName.split(" ")[0]} 👋
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "clamp(0.85rem, 2vw, 1rem)" }}>Here's what's happening with your courses today.</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <button className="btn-outline" style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }} onClick={() => setShowLiveModal(true)}>
            <Video size={16} /> <span>Live Session</span>
          </button>
          <button className="btn-outline" style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem", color: "#ec4899", borderColor: "rgba(236, 72, 153, 0.4)" }} onClick={() => setShowAiModal(true)}>
            <Sparkles size={16} /> <span>AI Quiz</span>
          </button>
          <button className="btn-primary" style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }} onClick={() => setShowUploadModal(true)}>
            <UploadCloud size={16} /> <span>Upload Lecture</span>
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {stats.map((s, i) => (
          <div key={i} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem", padding: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ width: "38px", height: "38px", borderRadius: "10px", background: "var(--primary-dark)", color: s.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {s.icon}
              </div>
              {statsLoading ? (
                <Loader2 size={14} className="animate-spin" style={{ color: "var(--text-muted)" }} />
              ) : (
                <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-muted)" }}>{s.change}</span>
              )}
            </div>
            <div>
              <div style={{ fontSize: "clamp(1.2rem, 3vw, 1.6rem)", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.15rem" }}>{s.value}</div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 500 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Two columns */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem", alignItems: "flex-start" }}>
        {/* Active Courses */}
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <BookOpen size={17} color="var(--accent-electric)" /> My Active Courses
            </h2>
            <Link href="/instructor/courses" style={{ fontSize: "0.82rem", color: "var(--accent-electric)", textDecoration: "none", fontWeight: 600 }}>View All</Link>
          </div>
          {courses.length === 0 ? (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
              <BookOpen size={36} style={{ margin: "0 auto 0.75rem", opacity: 0.3, display: "block" }} />
              <p style={{ fontSize: "0.9rem" }}>No courses yet. Create one in Course Admin.</p>
              <Link href="/dashboard/admin/courses" className="btn-primary" style={{ textDecoration: "none", display: "inline-block", marginTop: "1rem", padding: "0.6rem 1.25rem", fontSize: "0.85rem" }}>
                Create Course
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {courses.slice(0, 4).map((c, i) => (
                <div key={i} style={{ border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem", background: "var(--primary-card-hover)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                      <div style={{ width: "38px", height: "38px", borderRadius: "8px", background: "var(--primary-dark)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent-electric)", flexShrink: 0 }}>
                        <BarChart2 size={18} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: "0.92rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.2rem" }}>{c.title}</h3>
                        <div style={{ display: "flex", gap: "0.75rem", fontSize: "0.76rem", color: "var(--text-muted)", flexWrap: "wrap" }}>
                          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}><Users size={10} /> {(c.enrolled || 0).toLocaleString()}</span>
                          <span style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}><Star size={10} color="var(--accent-gold)" /> {c.rating || "N/A"}</span>
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: "0.75rem", color: "var(--accent-green)", fontWeight: 600, background: "var(--accent-green-dim, rgba(16,185,129,0.1))", padding: "0.2rem 0.5rem", borderRadius: "6px" }}>
                      {c.levels?.length || 0} Levels
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Needs Attention */}
        <div className="card">
          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Clock size={17} color="var(--accent-orange)" /> Needs Attention
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {recentSubmissions.length > 0 ? recentSubmissions.map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", padding: "0.75rem", borderRadius: "10px", background: "var(--primary-dark)", border: "1px solid var(--primary-border)" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--primary-deeper)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-main)", fontSize: "0.75rem", fontWeight: 700, flexShrink: 0 }}>
                  {s.student.charAt(0)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-main)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.student}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: "0.25rem" }}>{s.assignment}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.25rem" }}>
                    <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>{s.time}</span>
                    {s.status === "pending"
                      ? <span className="badge badge-red" style={{ fontSize: "0.6rem", padding: "0.15rem 0.4rem" }}>Needs Grading</span>
                      : <span className="badge badge-green" style={{ fontSize: "0.6rem", padding: "0.15rem 0.4rem" }}>Graded</span>}
                  </div>
                </div>
              </div>
            )) : (
              <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                <FileText size={32} style={{ margin: "0 auto 0.75rem", opacity: 0.3 }} />
                <p style={{ fontSize: "0.9rem" }}>No submissions yet.</p>
              </div>
            )}
          </div>
          <Link href="/instructor/assignments" style={{ display: "block", textAlign: "center", padding: "0.75rem", background: "var(--primary-dark)", borderRadius: "8px", color: "var(--text-main)", textDecoration: "none", fontSize: "0.85rem", fontWeight: 600, marginTop: "1rem" }}>
            View All Assignments →
          </Link>
        </div>
      </div>
    </div>
  );
}
