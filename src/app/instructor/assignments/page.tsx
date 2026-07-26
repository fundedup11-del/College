"use client";

import React, { useState, useEffect } from "react";
import { FileEdit, CheckCircle, Clock, FileText, Search, AlertCircle, X, Star, Send, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCourses } from "@/context/CourseContext";

interface PendingAssignment {
  id: string; student: string; studentId?: string; course: string; assignment: string;
  submittedAt: string; status: string; type: string; content: string;
}
interface GradedAssignment {
  id: string; student: string; course: string; assignment: string;
  submittedAt: string; gradedAt: string; score: string; type: string; feedback: string;
}

export default function InstructorAssignmentsPage() {
  const [activeTab, setActiveTab] = useState<"pending" | "graded">("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [pending, setPending] = useState<PendingAssignment[]>([]);
  const [graded, setGraded] = useState<GradedAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  // Grading modal state
  const [gradingItem, setGradingItem] = useState<PendingAssignment | null>(null);
  const [gradingScore, setGradingScore] = useState(80);
  const [gradingFeedback, setGradingFeedback] = useState("");
  const [gradingGrade, setGradingGrade] = useState("Pass");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // View feedback modal state
  const [viewFeedbackItem, setViewFeedbackItem] = useState<GradedAssignment | null>(null);

  const { courses } = useCourses();
  
  // Create Assignment modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ courseId: "", levelId: "", title: "", type: "typed_project", due: "", timeEst: "", instructions: "" });
  const [isCreating, setIsCreating] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  useEffect(() => {
    async function fetchSubmissions() {
      setLoading(true);
      const { data, error } = await supabase.from("submissions").select("*").order("created_at", { ascending: false });
      if (!error && data) {
        const newPending: PendingAssignment[] = [];
        const newGraded: GradedAssignment[] = [];
        data.forEach((sub: any) => {
          const formattedSub = {
            id: sub.id,
            student: sub.student || sub.student_name || "Unknown",
            studentId: sub.user_id || sub.student_id || undefined,
            assignment: sub.assignment || sub.assignment_title || "Unknown Assignment",
            course: sub.course || "General",
            submittedAt: sub.created_at ? new Date(sub.created_at).toLocaleString() : "Unknown",
            type: "Submission",
            content: sub.content || "No content provided."
          };
          
          if (sub.graded) {
            newGraded.push({
              ...formattedSub,
              gradedAt: sub.updated_at ? new Date(sub.updated_at).toLocaleString() : formattedSub.submittedAt,
              score: `${sub.score || 0}/100`,
              feedback: sub.feedback || "No feedback provided."
            });
          } else {
            newPending.push({
              ...formattedSub,
              status: "needs_grading"
            });
          }
        });
        setPending(newPending);
        setGraded(newGraded);
      }
      setLoading(false);
    }
    fetchSubmissions();
  }, []);

  const displayAssignments = activeTab === "pending" ? pending : graded;
  const filteredAssignments = displayAssignments.filter((a) =>
    a.student.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.course.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.assignment.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleGradeSubmit = async () => {
    if (!gradingItem) return;
    setIsSubmitting(true);
    
    try {
      const { error } = await supabase.from("submissions").update({
        graded: true,
        score: gradingScore,
        grade: gradingGrade,
        feedback: gradingFeedback || "No feedback provided."
      }).eq("id", gradingItem.id);

      if (error) throw error;

      const newGraded: GradedAssignment = {
        id: gradingItem.id,
        student: gradingItem.student,
        course: gradingItem.course,
        assignment: gradingItem.assignment,
        submittedAt: gradingItem.submittedAt,
        gradedAt: new Date().toLocaleString(),
        score: `${gradingScore}/100`,
        type: gradingItem.type,
        feedback: gradingFeedback || "No feedback provided.",
      };
      
      setGraded(g => [newGraded, ...g]);
      setPending(p => p.filter(x => x.id !== gradingItem.id));

      // Notify the student their assignment was graded
      if (gradingItem.studentId) {
        await supabase.from("notifications").insert({
          user_id: gradingItem.studentId,
          title: "Assignment Graded",
          message: `Your assignment "${gradingItem.assignment}" has been graded. Score: ${gradingScore}/100. ${gradingFeedback ? 'Feedback: ' + gradingFeedback : ''}`,
          type: gradingGrade === "Fail" ? "warning" : "success",
          link: "/dashboard/assignments"
        });
      }

      setGradingItem(null);
      setGradingFeedback("");
      setGradingScore(80);
      showToast(`✅ ${gradingItem.student}'s assignment graded — ${gradingScore}/100`);
    } catch (error: any) {
      showToast(`❌ Error: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateAssignment = async () => {
    if (!createForm.courseId || !createForm.levelId || !createForm.title) {
      showToast("❌ Please fill in the required fields (Course, Level, Title).");
      return;
    }
    setIsCreating(true);
    try {
      const { error } = await supabase.from("assignments").insert({
        id: `a-${Date.now()}`,
        level_id: createForm.levelId,
        title: createForm.title,
        type: createForm.type,
        due: createForm.due,
        time_est: createForm.timeEst,
        instructions: createForm.instructions
      });
      if (error) throw error;
      showToast("✅ Assignment successfully created and assigned!");
      setShowCreateModal(false);
      setCreateForm({ courseId: "", levelId: "", title: "", type: "typed_project", due: "", timeEst: "", instructions: "" });
    } catch (error: any) {
      showToast(`❌ Error: ${error.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 3000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.25rem" }}>Grade Assignments</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "clamp(0.82rem, 2vw, 1rem)" }}>Review submissions, provide feedback, and assign grades.</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", width: "100%", maxWidth: "380px" }}>
          <button className="btn-primary" onClick={() => setShowCreateModal(true)} style={{ whiteSpace: "nowrap" }}>
            <Plus size={16} style={{ marginRight: "0.5rem" }} /> Give Assignment
          </button>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search submissions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", padding: "0.6rem 1rem 0.6rem 2.2rem", color: "var(--text-main)", outline: "none", width: "100%", fontSize: "0.9rem" }}
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: "0", marginBottom: "2rem", borderBottom: "1px solid var(--primary-border)", overflowX: "auto" }}>
        <button onClick={() => setActiveTab("pending")} style={{ background: "none", border: "none", padding: "0.75rem 1.25rem", fontSize: "0.95rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: activeTab === "pending" ? "var(--accent-electric)" : "var(--text-secondary)", borderBottom: activeTab === "pending" ? "3px solid var(--accent-electric)" : "3px solid transparent", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Clock size={16} /> Needs Grading ({loading ? "..." : pending.length})
        </button>
        <button onClick={() => setActiveTab("graded")} style={{ background: "none", border: "none", padding: "0.75rem 1.25rem", fontSize: "0.95rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", color: activeTab === "graded" ? "var(--text-main)" : "var(--text-secondary)", borderBottom: activeTab === "graded" ? "3px solid var(--text-main)" : "3px solid transparent", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <CheckCircle size={16} /> Graded ({loading ? "..." : graded.length})
        </button>
      </div>

      {/* Assignment Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {filteredAssignments.map((assignment, idx) => (
          <div key={idx} className="card" style={{ padding: "1.25rem" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start" }}>
              <div style={{ width: "46px", height: "46px", borderRadius: "10px", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <FileText size={22} style={{ color: activeTab === "pending" ? "var(--accent-orange)" : "var(--accent-green)" }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", marginBottom: "0.4rem", flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.2rem" }}>{assignment.assignment}</h3>
                    <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>{assignment.course}</div>
                  </div>
                  {activeTab === "pending" ? (
                    <span className="badge badge-red" style={{ display: "flex", alignItems: "center", gap: "0.25rem", whiteSpace: "nowrap", flexShrink: 0 }}>
                      <AlertCircle size={12} /> Needs Grading
                    </span>
                  ) : (
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontSize: "1.15rem", fontWeight: 800, color: "var(--accent-green)" }}>{"score" in assignment ? assignment.score : ""}</div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{"gradedAt" in assignment ? `Graded ${assignment.gradedAt}` : ""}</div>
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--primary-border)", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <div style={{ width: "22px", height: "22px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.65rem" }}>
                      {assignment.student.charAt(0)}
                    </div>
                    <span style={{ fontWeight: 600, color: "var(--text-main)" }}>{assignment.student}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    <Clock size={12} /> {assignment.submittedAt}
                  </div>
                  <span style={{ padding: "0.15rem 0.5rem", background: "rgba(255,255,255,0.05)", borderRadius: "6px" }}>{assignment.type}</span>
                  <div style={{ marginLeft: "auto" }}>
                    {activeTab === "pending" ? (
                      <button className="btn-primary" style={{ padding: "0.55rem 1.1rem", fontSize: "0.85rem" }} onClick={() => { setGradingItem(assignment as PendingAssignment); setGradingScore(80); setGradingFeedback(""); }}>
                        Review &amp; Grade
                      </button>
                    ) : (
                      <button className="btn-outline" style={{ padding: "0.55rem 1.1rem", fontSize: "0.85rem" }} onClick={() => setViewFeedbackItem(assignment as GradedAssignment)}>
                        View Feedback
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        {filteredAssignments.length === 0 && (
          <div style={{ padding: "4rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "16px", border: "1px solid var(--primary-border)" }}>
            <FileEdit size={40} style={{ margin: "0 auto 1rem", opacity: 0.4, display: "block" }} />
            <h3 style={{ color: "var(--text-main)", fontSize: "1.2rem", marginBottom: "0.5rem" }}>No assignments found</h3>
            <p>{activeTab === "pending" ? "You're all caught up! No pending submissions." : "No graded assignments yet."}</p>
          </div>
        )}
      </div>

      {/* ─── Create Assignment Modal ─── */}
      {showCreateModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setShowCreateModal(false)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "640px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 24px 48px rgba(0,0,0,0.4)", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Give New Assignment</h2>
              <button onClick={() => setShowCreateModal(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Course</label>
                <select value={createForm.courseId} onChange={e => setCreateForm({ ...createForm, courseId: e.target.value, levelId: "" })} className="form-select">
                  <option value="">Select a course...</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>

              {createForm.courseId && (
                <div>
                  <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Course Level</label>
                  <select value={createForm.levelId} onChange={e => setCreateForm({ ...createForm, levelId: e.target.value })} className="form-select">
                    <option value="">Select a level...</option>
                    {courses.find(c => c.id === createForm.courseId)?.levels?.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Assignment Title</label>
                <input type="text" className="form-input" value={createForm.title} onChange={e => setCreateForm({ ...createForm, title: e.target.value })} placeholder="e.g. Midterm Essay" />
              </div>

              <div style={{ display: "flex", gap: "1rem" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Due Date</label>
                  <input type="text" className="form-input" value={createForm.due} onChange={e => setCreateForm({ ...createForm, due: e.target.value })} placeholder="e.g. Next Friday" />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Time Estimate</label>
                  <input type="text" className="form-input" value={createForm.timeEst} onChange={e => setCreateForm({ ...createForm, timeEst: e.target.value })} placeholder="e.g. 2 hours" />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Instructions</label>
                <textarea
                  value={createForm.instructions}
                  onChange={e => setCreateForm({ ...createForm, instructions: e.target.value })}
                  placeholder="Provide instructions to the students..."
                  rows={4}
                  style={{ width: "100%", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "0.85rem 1rem", color: "var(--text-main)", outline: "none", fontSize: "0.9rem", resize: "vertical", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
                <button className="btn-outline" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleCreateAssignment} disabled={isCreating} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {isCreating ? "Assigning..." : <><Send size={16} /> Assign to Students</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Grading Modal ─── */}
      {gradingItem && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setGradingItem(null)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "640px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 24px 48px rgba(0,0,0,0.4)", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 900, color: "var(--text-main)" }}>Grade Assignment</h2>
              <button onClick={() => setGradingItem(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>

            <div style={{ background: "var(--primary-dark)", borderRadius: "10px", padding: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.25rem" }}>{gradingItem.assignment}</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>by {gradingItem.student} · {gradingItem.course} · {gradingItem.submittedAt}</div>
              <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{gradingItem.content}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Score: <span style={{ color: "var(--accent-electric)", fontSize: "1.2rem" }}>{gradingScore}/100</span></label>
                <input type="range" min={0} max={100} value={gradingScore} onChange={e => setGradingScore(Number(e.target.value))} style={{ width: "100%", cursor: "pointer" }} />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  <span>0 – Fail</span><span>50 – Pass</span><span>100 – Perfect</span>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Grade</label>
                <select value={gradingGrade} onChange={e => setGradingGrade(e.target.value)} className="form-select">
                  <option>Distinction</option>
                  <option>Pass</option>
                  <option>Fail</option>
                  <option>Incomplete</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", fontSize: "0.9rem" }}>Feedback to Student</label>
                <textarea
                  value={gradingFeedback}
                  onChange={e => setGradingFeedback(e.target.value)}
                  placeholder="Write detailed feedback for the student..."
                  rows={4}
                  style={{ width: "100%", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "0.85rem 1rem", color: "var(--text-main)", outline: "none", fontSize: "0.9rem", resize: "vertical", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
                <button className="btn-outline" onClick={() => setGradingItem(null)}>Cancel</button>
                <button className="btn-primary" onClick={handleGradeSubmit} disabled={isSubmitting} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {isSubmitting ? "Submitting..." : <><Send size={16} /> Submit Grade</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── View Feedback Modal ─── */}
      {viewFeedbackItem && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setViewFeedbackItem(null)}>
          <div style={{ background: "var(--navy-900)", borderRadius: "16px", padding: "2rem", maxWidth: "560px", width: "100%", boxShadow: "0 24px 48px rgba(0,0,0,0.4)", border: "1px solid var(--primary-border)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 900, color: "var(--text-main)" }}>Assignment Feedback</h2>
              <button onClick={() => setViewFeedbackItem(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: "1rem" }}>
              <div style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.25rem" }}>{viewFeedbackItem.assignment}</div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>by {viewFeedbackItem.student} · graded {viewFeedbackItem.gradedAt}</div>
              <span style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--accent-green)" }}>{viewFeedbackItem.score}</span>
            </div>
            <div style={{ background: "var(--primary-dark)", borderRadius: "10px", padding: "1.25rem" }}>
              <p style={{ color: "var(--text-main)", fontSize: "0.95rem", lineHeight: 1.7, margin: 0 }}>{viewFeedbackItem.feedback}</p>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.25rem" }}>
              <button className="btn-outline" onClick={() => setViewFeedbackItem(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
