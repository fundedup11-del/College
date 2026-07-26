"use client";

import React, { useState, useEffect } from "react";
import { Search, Filter, CheckCircle, XCircle, FileText, ClipboardList, User, Clock, X, Star, ChevronDown } from "lucide-react";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";

interface Submission {
  id: string;
  student: string;
  email: string;
  assignment: string;
  course: string;
  submitted: string;
  content: string;
}

interface ReviewedSubmission extends Submission {
  score: number;
  grade: string;
  feedback: string;
}

export default function AdminAssignmentsPage() {
  const { courses } = useCourses();
  const courseNames = ["All Courses", ...courses.map(c => c.title)];
  const [activeTab, setActiveTab] = useState<"pending" | "reviewed">("pending");
  const [pendingSubmissions, setPendingSubmissions] = useState<Submission[]>([]);
  const [reviewedSubmissions, setReviewedSubmissions] = useState<ReviewedSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("All Courses");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null);
  const [viewingSubmission, setViewingSubmission] = useState<Submission | null>(null);
  const [gradeScore, setGradeScore] = useState(85);
  const [gradeStatus, setGradeStatus] = useState("Pass");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    async function fetchSubmissions() {
      setLoading(true);
      const { data, error } = await supabase.from("submissions").select("*").order("created_at", { ascending: false });
      if (!error && data) {
        const pending: Submission[] = [];
        const reviewed: ReviewedSubmission[] = [];
        data.forEach((sub: any) => {
          const formattedSub = {
            id: sub.id,
            student: sub.student || sub.student_name || "Unknown",
            email: sub.email || "",
            assignment: sub.assignment || sub.assignment_title || "Unknown Assignment",
            course: sub.course || "General",
            submitted: sub.created_at ? new Date(sub.created_at).toLocaleString() : "Unknown",
            content: sub.content || "No content provided."
          };
          if (sub.graded) {
            reviewed.push({
              ...formattedSub,
              score: sub.score || 0,
              grade: sub.grade || "Pass",
              feedback: sub.feedback || "No feedback provided."
            });
          } else {
            pending.push(formattedSub);
          }
        });
        setPendingSubmissions(pending);
        setReviewedSubmissions(reviewed);
      }
      setLoading(false);
    }
    fetchSubmissions();
  }, []);

  const filteredPending = pendingSubmissions.filter(s => {
    const matchSearch = !searchQuery ||
      s.student.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.assignment.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCourse = courseFilter === "All Courses" || s.course === courseFilter;
    return matchSearch && matchCourse;
  });

  const handleGradeSubmit = async () => {
    if (!gradingSubmission) return;
    setIsSubmitting(true);
    
    try {
      const { error } = await supabase.from("submissions").update({
        graded: true,
        score: gradeScore,
        grade: gradeStatus,
        feedback: gradeFeedback || "Good work overall."
      }).eq("id", gradingSubmission.id);

      if (error) throw error;

      const reviewed: ReviewedSubmission = {
        ...gradingSubmission,
        score: gradeScore,
        grade: gradeStatus,
        feedback: gradeFeedback || "Good work overall.",
      };
      setReviewedSubmissions(prev => [reviewed, ...prev]);
      setPendingSubmissions(prev => prev.filter(s => s.id !== gradingSubmission.id));
      setGradingSubmission(null);
      setGradeScore(85);
      setGradeStatus("Pass");
      setGradeFeedback("");
      showToast(`Graded: ${reviewed.assignment} — ${reviewed.grade} (${reviewed.score}%)`);
    } catch (error: any) {
      showToast(`Error grading: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const gradeColor = (g: string) => g === "Pass" ? "var(--accent-green)" : g === "Fail" ? "var(--accent-red)" : "var(--accent-gold)";

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {toast && (
        <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "340px" }}>
          {toast}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <ClipboardList size={26} color="var(--accent-electric)" /> Review Assignments
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", fontSize: "0.9rem" }}>Grade student submissions, provide feedback, and track assignment completion.</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <span className="badge badge-blue">{pendingSubmissions.length} Pending</span>
          <span className="badge badge-green">{reviewedSubmissions.length} Reviewed</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", borderBottom: "1px solid var(--primary-border)" }}>
        {(["pending", "reviewed"] as const).map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{ padding: "0.6rem 1.25rem", background: activeTab === t ? "var(--accent-electric-dim)" : "transparent", color: activeTab === t ? "var(--accent-electric)" : "var(--text-muted)", border: "none", borderRadius: "8px 8px 0 0", fontWeight: 700, cursor: "pointer", fontSize: "0.88rem", borderBottom: activeTab === t ? "2px solid var(--accent-electric)" : "2px solid transparent", transition: "all 0.2s" }}>
            {t === "pending" ? `Pending (${loading ? "..." : pendingSubmissions.length})` : `Reviewed (${loading ? "..." : reviewedSubmissions.length})`}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: "200px" }}>
          <Search size={16} style={{ position: "absolute", left: "0.9rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} type="text" placeholder="Search by student or assignment..."
            style={{ width: "100%", padding: "0.7rem 1rem 0.7rem 2.4rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontSize: "0.9rem", outline: "none", boxSizing: "border-box" }} />
        </div>
        <div style={{ position: "relative" }}>
          <button className="btn-outline" onClick={() => setShowFilterMenu(f => !f)} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Filter size={15} /> {courseFilter} <ChevronDown size={14} />
          </button>
          {showFilterMenu && (
            <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, background: "#fff", border: "1px solid var(--primary-border)", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 50, minWidth: "180px", overflow: "hidden" }}>
              {courseNames.map(c => (
                <button key={c} onClick={() => { setCourseFilter(c); setShowFilterMenu(false); }}
                  style={{ display: "block", width: "100%", padding: "0.75rem 1rem", textAlign: "left", background: courseFilter === c ? "var(--accent-electric-dim)" : "transparent", color: courseFilter === c ? "var(--accent-electric)" : "var(--text-main)", border: "none", cursor: "pointer", fontSize: "0.88rem", fontWeight: courseFilter === c ? 700 : 400 }}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeTab === "pending" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {filteredPending.length === 0 ? (
            <div style={{ textAlign: "center", padding: "4rem 2rem", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)", color: "var(--text-muted)" }}>
              <CheckCircle size={48} style={{ margin: "0 auto 1rem", opacity: 0.4, display: "block" }} />
              <h3 style={{ color: "var(--text-main)", marginBottom: "0.5rem" }}>All caught up!</h3>
              <p>{searchQuery ? `No results for "${searchQuery}"` : "No pending assignments to review."}</p>
            </div>
          ) : filteredPending.map(sub => (
            <div key={sub.id} style={{ background: "var(--primary-card)", padding: "1.5rem", borderRadius: "12px", border: "1px solid var(--primary-border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
              <div style={{ display: "flex", gap: "1.25rem", alignItems: "center", flex: 1, minWidth: "200px" }}>
                <div style={{ background: "var(--accent-electric-dim)", color: "var(--accent-electric)", padding: "0.9rem", borderRadius: "12px", flexShrink: 0 }}>
                  <FileText size={22} />
                </div>
                <div>
                  <h3 style={{ color: "var(--text-main)", fontSize: "1rem", marginBottom: "0.25rem", fontWeight: 700 }}>{sub.assignment}</h3>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.83rem", display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}><User size={13} /> {sub.student}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}><Clock size={13} /> {sub.submitted}</span>
                    <span className="badge badge-blue" style={{ fontSize: "0.7rem" }}>{sub.course}</span>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
                <button className="btn-outline btn-sm" onClick={() => setViewingSubmission(sub)} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <FileText size={14} /> View
                </button>
                <button className="btn-primary btn-sm" onClick={() => setGradingSubmission(sub)} style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <Star size={14} /> Grade
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "reviewed" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {reviewedSubmissions.length === 0 ? (
            <div style={{ textAlign: "center", padding: "4rem 2rem", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)", color: "var(--text-muted)" }}>
              <ClipboardList size={48} style={{ margin: "0 auto 1rem", opacity: 0.4, display: "block" }} />
              <h3 style={{ color: "var(--text-main)", marginBottom: "0.5rem" }}>No reviewed assignments yet</h3>
              <p>Graded submissions will appear here.</p>
            </div>
          ) : reviewedSubmissions.map(sub => (
            <div key={sub.id} style={{ background: "var(--primary-card)", padding: "1.5rem", borderRadius: "12px", border: `1px solid ${gradeColor(sub.grade)}40`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
              <div style={{ display: "flex", gap: "1.25rem", alignItems: "center", flex: 1 }}>
                <div style={{ background: `${gradeColor(sub.grade)}15`, color: gradeColor(sub.grade), padding: "0.9rem", borderRadius: "12px", flexShrink: 0 }}>
                  {sub.grade === "Pass" ? <CheckCircle size={22} /> : <XCircle size={22} />}
                </div>
                <div>
                  <h3 style={{ color: "var(--text-main)", fontSize: "1rem", marginBottom: "0.25rem", fontWeight: 700 }}>{sub.assignment}</h3>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.83rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                    <span>{sub.student}</span>
                    <span className="badge badge-blue" style={{ fontSize: "0.7rem" }}>{sub.course}</span>
                  </div>
                  {sub.feedback && <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.35rem", fontStyle: "italic" }}>"{ sub.feedback }"</p>}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: "1.6rem", fontWeight: 900, color: gradeColor(sub.grade) }}>{sub.score}%</div>
                <span style={{ fontSize: "0.8rem", fontWeight: 700, color: gradeColor(sub.grade) }}>{sub.grade}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {gradingSubmission && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setGradingSubmission(null)}>
          <div style={{ background: "#fff", borderRadius: "16px", padding: "2rem", maxWidth: "560px", width: "100%", boxShadow: "0 24px 48px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.3rem", fontWeight: 900, color: "var(--text-main)" }}>Grade Submission</h2>
              <button onClick={() => setGradingSubmission(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ background: "var(--primary-dark)", borderRadius: "10px", padding: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.25rem" }}>{gradingSubmission.assignment}</div>
              <div style={{ fontSize: "0.83rem", color: "var(--text-muted)" }}>{gradingSubmission.student} · {gradingSubmission.course} · Submitted {gradingSubmission.submitted}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.83rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: "0.5rem" }}>Score: {gradeScore}%</label>
                <input type="range" min={0} max={100} value={gradeScore} onChange={e => setGradeScore(Number(e.target.value))} style={{ width: "100%", accentColor: gradeScore >= 80 ? "#10b981" : gradeScore >= 60 ? "#f0b429" : "#ef4444" }} />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}><span>0%</span><span style={{ fontSize: "1.4rem", fontWeight: 900, color: gradeScore >= 80 ? "var(--accent-green)" : gradeScore >= 60 ? "var(--accent-gold)" : "var(--accent-red)" }}>{gradeScore}%</span><span>100%</span></div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.83rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: "0.5rem" }}>Grade</label>
                <div style={{ display: "flex", gap: "0.75rem" }}>
                  {["Pass", "Fail", "Needs Revision"].map(g => (
                    <button key={g} onClick={() => setGradeStatus(g)}
                      style={{ flex: 1, padding: "0.6rem 0.5rem", borderRadius: "8px", border: `2px solid ${gradeStatus === g ? gradeColor(g) : "var(--primary-border)"}`, background: gradeStatus === g ? `${gradeColor(g)}15` : "transparent", color: gradeStatus === g ? gradeColor(g) : "var(--text-muted)", fontWeight: 700, cursor: "pointer", fontSize: "0.82rem", transition: "all 0.15s" }}>
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.83rem", fontWeight: 700, color: "var(--text-secondary)", marginBottom: "0.5rem" }}>Feedback for Student</label>
                <textarea value={gradeFeedback} onChange={e => setGradeFeedback(e.target.value)} rows={4} placeholder="Write constructive feedback..." style={{ width: "100%", padding: "0.75rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontSize: "0.9rem", resize: "vertical", outline: "none", boxSizing: "border-box" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "1rem", marginTop: "1.75rem" }}>
              <button className="btn-outline" onClick={() => setGradingSubmission(null)} style={{ flex: 1, justifyContent: "center" }}>Cancel</button>
              <button className="btn-primary" onClick={handleGradeSubmit} disabled={isSubmitting} style={{ flex: 2, justifyContent: "center" }}>
                {isSubmitting ? "Saving..." : `Submit Grade (${gradeScore}% · ${gradeStatus})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingSubmission && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setViewingSubmission(null)}>
          <div style={{ background: "#fff", borderRadius: "16px", padding: "2rem", maxWidth: "640px", width: "100%", maxHeight: "80vh", overflowY: "auto", boxShadow: "0 24px 48px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Submission: {viewingSubmission.assignment}</h2>
              <button onClick={() => setViewingSubmission(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
              <div><span style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", textTransform: "uppercase", letterSpacing: "0.05em" }}>Student</span><strong style={{ color: "var(--text-main)" }}>{viewingSubmission.student}</strong></div>
              <div><span style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", textTransform: "uppercase", letterSpacing: "0.05em" }}>Course</span><strong style={{ color: "var(--text-main)" }}>{viewingSubmission.course}</strong></div>
              <div><span style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", textTransform: "uppercase", letterSpacing: "0.05em" }}>Submitted</span><strong style={{ color: "var(--text-main)" }}>{viewingSubmission.submitted}</strong></div>
            </div>
            <div style={{ background: "var(--primary-dark)", borderRadius: "10px", padding: "1.5rem" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)", marginBottom: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>Submission Content</div>
              <p style={{ color: "var(--text-main)", fontSize: "0.92rem", lineHeight: 1.7, margin: 0 }}>{viewingSubmission.content}</p>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.5rem", gap: "0.75rem" }}>
              <button className="btn-outline" onClick={() => setViewingSubmission(null)}>Close</button>
              <button className="btn-primary" onClick={() => { setViewingSubmission(null); setGradingSubmission(viewingSubmission); }}>Grade This Submission</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
