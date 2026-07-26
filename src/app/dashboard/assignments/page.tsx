"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import styles from "./assignments.module.css";
import { useCourses } from "@/context/CourseContext";
import { Assignment } from "@/context/initialCourses";
import { supabase } from "@/lib/supabase";
import { ClipboardList, Calendar, Clock, Upload, Target, X, FileText, CheckCircle, Loader2, ExternalLink } from "lucide-react";

export default function AssignmentsPage() {
  const { courses, submitAssignment } = useCourses();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Real submission records (grade, feedback, content) keyed by assignment id.
  // The course context only tracks status, so we load the actual rows here to show
  // genuine grades and feedback instead of placeholders.
  interface SubInfo { score: number | null; grade: string | null; feedback: string | null; content: string | null; fileUrl: string | null; }
  const [subInfo, setSubInfo] = useState<Record<string, SubInfo>>({});

  const loadSubmissions = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("submissions")
      .select("assignment_id, assignment, score, grade, feedback, content, file_url")
      .eq("user_id", user.id);
    const map: Record<string, SubInfo> = {};
    (data || []).forEach((r: { assignment_id: string | null; assignment: string | null; score: number | null; grade: string | null; feedback: string | null; content: string | null; file_url: string | null }) => {
      const info: SubInfo = { score: r.score, grade: r.grade, feedback: r.feedback, content: r.content, fileUrl: r.file_url };
      if (r.assignment_id) map[r.assignment_id] = info;
      if (r.assignment) map[r.assignment] = info;
    });
    setSubInfo(map);
  }, []);

  useEffect(() => {
    (async () => { await loadSubmissions(); })();
  }, [loadSubmissions]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Gather all assignments across all levels across all courses
  const allAssignments: { courseId: string; levelId: string; courseTitle: string; levelName: string; assignment: Assignment }[] = [];
  courses.forEach((c) => {
    c.levels?.forEach((l) => {
      l.assignments?.forEach((a) => {
        allAssignments.push({ courseId: c.id, levelId: l.id, courseTitle: c.title, levelName: l.name, assignment: a });
      });
    });
  });

  const pendingAssignments = allAssignments.filter((a) => a.assignment.status === "pending" || a.assignment.status === "not_started");
  const completedAssignments = allAssignments.filter((a) => a.assignment.status === "submitted" || a.assignment.status === "graded");

  const [activeAssignment, setActiveAssignment] = useState<{ courseId: string; levelId: string; courseTitle: string; levelName: string; assignment: Assignment } | null>(null);
  const [submissionText, setSubmissionText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewModal, setViewModal] = useState<{ title: string; content: string } | null>(null);

  const handleSubmit = async () => {
    if (!activeAssignment) return;
    const { data: { user } } = await supabase.auth.getUser();
    const finalText = uploadedFileUrl
      ? `File: ${uploadedFileUrl}`
      : submissionText;
    if (!finalText.trim()) {
      showToast('Please add text or upload a file before submitting.');
      return;
    }
    // Save to submissions table
    try {
      await supabase.from('submissions').insert({
        student: user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student',
        assignment: activeAssignment.assignment.title,
        course_id: activeAssignment.courseId,
        level_id: activeAssignment.levelId,
        assignment_id: activeAssignment.assignment.id,
        user_id: user?.id,
        content: uploadedFileUrl ? undefined : submissionText,
        file_url: uploadedFileUrl || undefined,
        graded: false,
        created_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('Could not save to submissions table:', e);
    }
    // Update local context state
    submitAssignment(activeAssignment.courseId, activeAssignment.levelId, activeAssignment.assignment.id, finalText);
    showToast(`Assignment '${activeAssignment.assignment.title}' submitted successfully!`);
    setActiveAssignment(null);
    setSubmissionText('');
    setUploadedFileUrl(null);
    setUploadedFileName(null);
    void loadSubmissions();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id || "anonymous";
      const filePath = `${userId}/${Date.now()}_${file.name}`;
      const { error } = await supabase.storage
        .from("assignments")
        .upload(filePath, file, { upsert: true });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("assignments").getPublicUrl(filePath);
      setUploadedFileUrl(urlData.publicUrl);
      setUploadedFileName(file.name);
      showToast(`✅ '${file.name}' uploaded successfully!`);
    } catch (err: any) {
      showToast(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toastMessage}
        </div>
      )}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}><ClipboardList size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Assignments</h1>
          <p className={styles.subtitle}>Manage your upcoming assignments and view past submissions.</p>
        </div>
      </div>

      <div className={styles.grid}>
        <div>
          <h2 className={styles.sectionLabel}>To Do ({pendingAssignments.length})</h2>
          {pendingAssignments.length === 0 ? (
            <div style={{ background: "var(--primary-card)", padding: "2rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
              No pending assignments. Great job!
            </div>
          ) : (
            <div className={styles.assignmentList}>
              {pendingAssignments.map(({ courseId, levelId, courseTitle, levelName, assignment }, i) => (
                <div key={i} className={styles.assignmentCard}>
                  <div className={styles.assignmentHeader}>
                    <div className={styles.assignmentCourseInfo}>
                      <span className="badge badge-blue">{levelName}</span>
                      <span className={styles.assignmentCourseName}>{courseTitle}</span>
                    </div>
                    <span className={`badge ${assignment.status === "pending" ? "badge-gold" : "badge-outline"}`}>
                      {assignment.status === "pending" ? "IN PROGRESS" : "NOT STARTED"}
                    </span>
                  </div>
                  <h3 className={styles.assignmentTitle}>{assignment.title}</h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>{assignment.instructions}</p>
                  <div className={styles.assignmentMeta}>
                    <span><Calendar size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> Due: {assignment.due}</span>
                    <span><Clock size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> Est. Time: {assignment.timeEst}</span>
                  </div>
                  <div className={styles.assignmentActions}>
                    <button className="btn-primary btn-sm" onClick={() => setActiveAssignment({ courseId, levelId, courseTitle, levelName, assignment })}>
                      Continue Work →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className={styles.sectionLabel}>Completed ({completedAssignments.length})</h2>
          {completedAssignments.length === 0 ? (
            <div style={{ background: "var(--primary-card)", padding: "2rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
              No completed assignments yet.
            </div>
          ) : (
            <div className={styles.assignmentList}>
              {completedAssignments.map(({ courseTitle, levelName, assignment }, i) => {
                const info = subInfo[assignment.id] || subInfo[assignment.title];
                const gradeDisplay = assignment.status === "graded"
                  ? (info?.grade || (info?.score != null ? `${info.score}%` : "Pending"))
                  : null;
                return (
                <div key={i} className={`${styles.assignmentCard} ${styles.assignmentCompleted}`}>
                  <div className={styles.assignmentHeader}>
                    <div className={styles.assignmentCourseInfo}>
                      <span className="badge badge-blue">{levelName}</span>
                      <span className={styles.assignmentCourseName}>{courseTitle}</span>
                    </div>
                    <span className={`badge ${assignment.status === "graded" ? "badge-green" : "badge-blue"}`}>
                      {assignment.status === "graded" ? "GRADED" : "SUBMITTED"}
                    </span>
                  </div>
                  <h3 className={styles.assignmentTitle}>{assignment.title}</h3>
                  <div className={styles.assignmentMeta}>
                    <span><Upload size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> {assignment.status === "graded" ? "Graded" : "Submitted"}</span>
                    {gradeDisplay && <span><Target size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> Grade: <strong style={{ color: "var(--accent-green)" }}>{gradeDisplay}</strong></span>}
                  </div>
                  <div className={styles.assignmentActions}>
                    <button className="btn-outline btn-sm" onClick={() => {
                      if (info?.fileUrl) {
                        window.open(info.fileUrl, "_blank");
                      } else {
                        setViewModal({ title: `Submission: ${assignment.title}`, content: info?.content || "No submission content found." });
                      }
                    }}>View Submission</button>
                    {assignment.status === "graded" && <button className="btn-ghost btn-sm" onClick={() => setViewModal({ title: `Feedback: ${assignment.title}`, content: info?.feedback || "No feedback provided yet." })}><CheckCircle size={14} style={{ marginRight: "0.25rem" }} />View Feedback</button>}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Assignment Submission Modal */}
      {activeAssignment && (
        <div style={{ position: "fixed", inset: 0, background: "var(--primary-card)", backdropFilter: "blur(12px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
          <div style={{ background: "#091220", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "2.5rem", maxWidth: "800px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "var(--shadow-glow-blue)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
              <div>
                <span className="badge badge-purple" style={{ marginBottom: "0.75rem", display: "inline-block" }}>{activeAssignment.assignment.type.replace('_', ' ').toUpperCase()}</span>
                <h2 style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--text-main)" }}>{activeAssignment.assignment.title}</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginTop: "0.25rem" }}>
                  {activeAssignment.courseTitle} · {activeAssignment.levelName}
                </p>
              </div>
              <button className="btn-icon" onClick={() => setActiveAssignment(null)}><X size={16} /></button>
            </div>

            <div style={{ background: "rgba(0,0,0,0.02)", padding: "1.25rem", borderRadius: "12px", marginBottom: "2rem", border: "1px solid var(--primary-border)" }}>
              <h4 style={{ fontSize: "0.9rem", color: "var(--accent-electric)", textTransform: "uppercase", marginBottom: "0.5rem" }}>Instructions</h4>
              <p style={{ color: "var(--text-main)", fontSize: "0.95rem", lineHeight: 1.6 }}>{activeAssignment.assignment.instructions}</p>
            </div>

            <div style={{ marginBottom: "2rem" }}>
              <h4 style={{ fontSize: "1rem", color: "var(--text-main)", marginBottom: "1rem" }}>Your Submission</h4>

              {activeAssignment.assignment.type === 'typed_project' && (
                <textarea 
                  placeholder="Type your project code or content here..."
                  rows={10}
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  style={{ width: "100%", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(0,0,0,0.15)", borderRadius: "12px", padding: "1rem", color: "var(--text-main)", fontFamily: "monospace", fontSize: "0.9rem", resize: "vertical" }}
                />
              )}

              {activeAssignment.assignment.type === 'long_form' && (
                <textarea 
                  placeholder="Write your detailed essay or long-form answer here..."
                  rows={12}
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  style={{ width: "100%", background: "rgba(0,0,0,0.02)", border: "1px solid rgba(0,0,0,0.15)", borderRadius: "12px", padding: "1rem", color: "var(--text-main)", fontSize: "1rem", resize: "vertical", lineHeight: 1.6 }}
                />
              )}

              {activeAssignment.assignment.type === 'research' && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <textarea 
                    placeholder="Summarize your research findings..."
                    rows={6}
                    value={submissionText}
                    onChange={(e) => setSubmissionText(e.target.value)}
                    style={{ width: "100%", background: "rgba(0,0,0,0.02)", border: "1px solid rgba(0,0,0,0.15)", borderRadius: "12px", padding: "1rem", color: "var(--text-main)", fontSize: "1rem", resize: "vertical" }}
                  />
                </div>
              )}

              {!['typed_project', 'long_form', 'research', 'pdf_submission', 'file_upload'].includes(activeAssignment.assignment.type) && (
                <textarea
                  placeholder="Type your response here..."
                  rows={8}
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  style={{ width: "100%", background: "rgba(0,0,0,0.02)", border: "1px solid rgba(0,0,0,0.15)", borderRadius: "12px", padding: "1rem", color: "var(--text-main)", fontSize: "1rem", resize: "vertical", lineHeight: 1.6 }}
                />
              )}

              {(activeAssignment.assignment.type === 'pdf_submission' || activeAssignment.assignment.type === 'file_upload') && (
                <div style={{ border: `2px dashed ${uploadedFileUrl ? "var(--accent-green)" : "rgba(255,255,255,0.15)"}`, borderRadius: "8px", padding: "3rem 2rem", textAlign: "center", background: "rgba(0,0,0,0.01)" }}>
                  {uploading ? (
                    <>
                      <Loader2 size={48} className="animate-spin" style={{ margin: "0 auto 1rem", color: "var(--accent-electric)" }} />
                      <p style={{ color: "var(--text-muted)" }}>Uploading to secure storage...</p>
                    </>
                  ) : uploadedFileUrl ? (
                    <>
                      <CheckCircle size={48} style={{ margin: "0 auto 1rem", color: "var(--accent-green)", display: "block" }} />
                      <p style={{ color: "var(--accent-green)", fontWeight: 700, marginBottom: "0.5rem" }}>File uploaded successfully!</p>
                      <a href={uploadedFileUrl} target="_blank" rel="noreferrer" style={{ color: "var(--accent-electric)", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                        <ExternalLink size={14} /> {uploadedFileName}
                      </a>
                      <br />
                      <button className="btn-ghost btn-sm" style={{ marginTop: "1rem" }} onClick={() => fileInputRef.current?.click()}>Replace File</button>
                    </>
                  ) : (
                    <>
                      <div style={{ marginBottom: "1rem" }}><FileText size={48} style={{ display: "inline", verticalAlign: "middle", opacity: 0.4 }} /></div>
                      <h3 style={{ fontSize: "1.2rem", marginBottom: "0.5rem" }}>Upload File</h3>
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", marginBottom: "1rem" }}>PDF, DOCX, ZIP up to 50MB</p>
                      <button className="btn-outline" onClick={() => fileInputRef.current?.click()}>Select File</button>
                    </>
                  )}
                  <input type="file" ref={fileInputRef} style={{ display: "none" }} onChange={handleFileUpload} accept=".pdf,.docx,.doc,.zip,.py,.ipynb,.txt" />
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "1.5rem" }}>
              <button className="btn-outline" onClick={() => setActiveAssignment(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleSubmit}><Upload size={16} style={{ marginRight: "0.5rem" }} /> Submit Assignment</button>
            </div>
          </div>
        </div>
      )}

      {/* View Submission / Feedback Modal */}
      {viewModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(8px)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setViewModal(null)}>
          <div style={{ background: "#fff", borderRadius: "16px", padding: "2rem", maxWidth: "600px", width: "100%", maxHeight: "80vh", overflowY: "auto", boxShadow: "0 24px 48px rgba(0,0,0,0.2)" }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 900, color: "var(--text-main)" }}>{viewModal.title}</h2>
              <button onClick={() => setViewModal(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={20} /></button>
            </div>
            <div style={{ background: "var(--primary-dark)", borderRadius: "10px", padding: "1.25rem" }}>
              <p style={{ color: "var(--text-main)", fontSize: "0.95rem", lineHeight: 1.7, whiteSpace: "pre-wrap", margin: 0 }}>{viewModal.content}</p>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.25rem" }}>
              <button className="btn-outline" onClick={() => setViewModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
