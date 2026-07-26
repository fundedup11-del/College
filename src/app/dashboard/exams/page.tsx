"use client";

import React, { useState, useEffect, useCallback } from "react";
import styles from "./exams.module.css";
import Link from "next/link";
import { useCourses } from "@/context/CourseContext";
import { Exam } from "@/context/initialCourses";
import { ClipboardCheck, Info, Calendar, Clock, HelpCircle, Target, RefreshCw, Rocket, BarChart2, Award, ClipboardList, Lightbulb, X, CheckCircle, XCircle, Timer } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface ActiveExam {
  courseId: string;
  levelId: string;
  exam: Exam;
}

export default function ExamsPage() {
  const { courses, saveExamResult } = useCourses();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeExam, setActiveExam] = useState<ActiveExam | null>(null);

  // Exam-taking state
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [score, setScore] = useState(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSubmitExam = useCallback(async () => {
    if (!activeExam) return;
    const questions = activeExam.exam.questions || [];

    if (questions.length === 0) {
      // No questions defined yet — show a message instead of passing
      showToast("This exam has no questions yet. Ask your instructor to add them.");
      setActiveExam(null);
      return;
    }

    let correct = 0;
    questions.forEach((q: any, i: number) => {
      if (answers[i] === q.correctAnswer) correct++;
    });

    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const passed = pct >= (activeExam.exam.passingScore || 80);
    setScore(pct);
    setSubmitted(true);
    saveExamResult(activeExam.courseId, activeExam.levelId, activeExam.exam.id, passed, pct);

    // If passed, issue the certificate via the server API
    if (passed) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          await fetch("/api/certificates/issue", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              courseId: activeExam.courseId,
              levelId: activeExam.levelId,
              examId: activeExam.exam.id,
            }),
          });
        }
      } catch (err) {
        console.error("Certificate issuance error:", err);
      }
    }
  }, [activeExam, answers, saveExamResult]);

  // Countdown timer
  useEffect(() => {
    if (!activeExam || submitted || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(interval);
          void handleSubmitExam();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeExam, submitted, timeLeft, handleSubmitExam]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleLaunchExam = (e: ActiveExam) => {
    setActiveExam(e);
    setCurrentQ(0);
    setAnswers({});
    setSubmitted(false);
    setTimeLeft((e.exam.duration || 30) * 60);
    setScore(0);
  };

  const handleCloseExam = () => {
    setActiveExam(null);
    setSubmitted(false);
    setAnswers({});
    setCurrentQ(0);
  };

  // Gather all exams from all courses
  const allExams: { courseId: string; levelId: string; courseTitle: string; exam: Exam }[] = [];
  courses.forEach((c) => {
    c.levels?.forEach((l) => {
      l.exams?.forEach((e) => {
        allExams.push({ courseId: c.id, levelId: l.id, courseTitle: c.title, exam: e });
      });
    });
  });

  const upcomingExams = allExams.filter((e) => e.exam.status !== "passed");
  const completedExams = allExams.filter((e) => e.exam.status === "passed");

  const questions = activeExam?.exam.questions || [];
  const currentQuestion = questions[currentQ];
  const passed = score >= (activeExam?.exam.passingScore || 80);

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toastMessage}
        </div>
      )}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}><ClipboardCheck size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Exams & Assessments</h1>
          <p className={styles.subtitle}>Scheduled exams, practice tests, and your exam history</p>
        </div>
      </div>

      <div className={styles.infoBanner}>
        <span className={styles.infoBannerIcon}><Info size={16} /></span>
        <p>All exams require a score of <strong>80% or higher</strong> to pass and unlock your level certificate. You have up to <strong>3 attempts</strong> per exam.</p>
      </div>

      <div className={styles.grid}>
        <div>
          <h2 className={styles.sectionLabel}>Upcoming Exams ({upcomingExams.length})</h2>
          {upcomingExams.length === 0 ? (
            <div style={{ background: "var(--primary-card)", padding: "2rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
              No upcoming exams. Exams are added to your courses by your instructor.
            </div>
          ) : (
            <div className={styles.examsList}>
              {upcomingExams.map((e, i) => (
                <div key={i} className={styles.examCard}>
                  <div className={styles.examTop}>
                    <div>
                      <span className="badge badge-blue">{e.courseTitle}</span>
                      <h3 className={styles.examTitle}>{e.exam.title}</h3>
                      <div className={styles.examMeta}>
                        <span><Calendar size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.date}</span>
                        <span><Clock size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.duration} min</span>
                        <span><HelpCircle size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.questionsCount || (e.exam.questions?.length ?? 0)} questions</span>
                        <span><Target size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.passingScore}% to pass</span>
                        <span><RefreshCw size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.attempts - e.exam.attemptsUsed} attempts left</span>
                      </div>
                    </div>
                    <span className={`badge ${e.exam.status === "upcoming" ? "badge-blue" : "badge-gold"}`}>
                      {e.exam.status.toUpperCase()}
                    </span>
                  </div>
                  <div className={styles.examActions}>
                    {e.exam.attemptsUsed < e.exam.attempts ? (
                      <button className="btn-primary btn-sm" onClick={() => handleLaunchExam(e)}>
                        <Rocket size={16} style={{ marginRight: "0.5rem", display: "inline", verticalAlign: "middle" }} /> Start Exam
                      </button>
                    ) : (
                      <span style={{ color: "var(--accent-red)", fontSize: "0.85rem" }}>No attempts remaining</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <h2 className={styles.sectionLabel} style={{ marginTop: "2rem" }}>Completed Exams ({completedExams.length})</h2>
          {completedExams.length === 0 ? (
            <div style={{ background: "var(--primary-card)", padding: "2rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
              No completed exams yet.
            </div>
          ) : (
            <div className={styles.examsList}>
              {completedExams.map((e, i) => (
                <div key={i} className={`${styles.examCard} ${styles.examPassed}`}>
                  <div className={styles.examTop}>
                    <div>
                      <span className="badge badge-blue">{e.courseTitle}</span>
                      <h3 className={styles.examTitle}>{e.exam.title}</h3>
                      <div className={styles.examMeta}>
                        <span><Calendar size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.date}</span>
                        <span><Clock size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {e.exam.duration} min</span>
                        <span><RefreshCw size={14} style={{ display: "inline", verticalAlign: "middle" }} /> Attempt {e.exam.attemptsUsed}/{e.exam.attempts}</span>
                      </div>
                    </div>
                    <div className={styles.examScore}>
                      <div className={styles.examScoreNum} style={{ color: "#10b981" }}>{e.exam.score || 0}%</div>
                      <span className="badge badge-green">PASSED</span>
                    </div>
                  </div>
                  <div className={styles.examActions}>
                    <Link href="/dashboard/certificates" className="btn-gold btn-sm"><Award size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> View Certificate</Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Practice sidebar */}
        <div>
          <h2 className={styles.sectionLabel}><ClipboardList size={20} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Practice Tests</h2>
          <div className={styles.practiceList}>
            <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "2rem", textAlign: "center", color: "var(--text-muted)", border: "1px solid var(--primary-border)" }}>
              <ClipboardList size={36} style={{ opacity: 0.3, margin: "0 auto 1rem", display: "block" }} />
              <p style={{ fontWeight: 600, color: "var(--text-main)", marginBottom: "0.5rem" }}>Practice Tests Coming Soon</p>
              <p style={{ fontSize: "0.85rem" }}>Your instructor will add practice tests to help you prepare for exams.</p>
            </div>
          </div>

          <div className={styles.tipsCard}>
            <h3><Lightbulb size={20} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Exam Tips</h3>
            <ul className={styles.tipsList}>
              {["Complete all module quizzes first", "Score 80%+ on practice tests", "Review instructor notes before exam", "Ensure stable internet connection", "Take exam in a quiet environment"].map((t, i) => (
                <li key={i} className={styles.tip}><span style={{ color: "var(--accent-electric)" }}>→</span> {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Real Exam Modal */}
      {activeExam && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
          <div style={{ background: "#0d1829", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "2rem", maxWidth: "760px", width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "var(--shadow-glow-blue)" }}>

            {!submitted ? (
              <>
                {/* Exam Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
                  <div>
                    <div className="badge badge-blue" style={{ marginBottom: "0.5rem" }}>{activeExam.exam.title}</div>
                    <div style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Question {currentQ + 1} of {questions.length}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: timeLeft < 120 ? "var(--accent-red)" : "var(--accent-electric)", fontWeight: 700, fontSize: "1.1rem" }}>
                      <Timer size={18} /> {formatTime(timeLeft)}
                    </div>
                    <button onClick={handleCloseExam} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}><X size={20} /></button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="progress-bar" style={{ marginBottom: "2rem" }}>
                  <div className="progress-fill" style={{ width: `${((currentQ + 1) / Math.max(questions.length, 1)) * 100}%` }} />
                </div>

                {questions.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-muted)" }}>
                    <HelpCircle size={48} style={{ margin: "0 auto 1rem", opacity: 0.4 }} />
                    <h3 style={{ color: "var(--text-main)", marginBottom: "0.5rem" }}>No Questions Yet</h3>
                    <p>Your instructor hasn't added exam questions yet. Check back later!</p>
                    <button className="btn-outline" style={{ marginTop: "1.5rem" }} onClick={handleCloseExam}>Close</button>
                  </div>
                ) : (
                  <>
                    <h2 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "1.5rem", lineHeight: 1.5 }}>
                      {currentQuestion?.text || currentQuestion?.question || `Question ${currentQ + 1}`}
                    </h2>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "2rem" }}>
                      {(currentQuestion?.options || ["True", "False"]).map((opt: string, oi: number) => (
                        <button
                          key={oi}
                          onClick={() => setAnswers(prev => ({ ...prev, [currentQ]: oi }))}
                          style={{
                            padding: "1rem 1.25rem", borderRadius: "10px", textAlign: "left", cursor: "pointer",
                            border: `2px solid ${answers[currentQ] === oi ? "var(--accent-electric)" : "var(--primary-border)"}`,
                            background: answers[currentQ] === oi ? "var(--accent-electric-dim)" : "var(--primary-dark)",
                            color: "var(--text-main)", fontSize: "0.95rem", transition: "all 0.2s",
                            fontWeight: answers[currentQ] === oi ? 600 : 400,
                          }}
                        >
                          <span style={{ color: "var(--text-muted)", marginRight: "0.75rem", fontSize: "0.8rem" }}>{String.fromCharCode(65 + oi)}.</span>
                          {opt}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: "1rem", justifyContent: "space-between" }}>
                      <button className="btn-outline btn-sm" onClick={() => setCurrentQ(q => Math.max(0, q - 1))} disabled={currentQ === 0}>← Previous</button>
                      {currentQ < questions.length - 1 ? (
                        <button className="btn-primary btn-sm" onClick={() => setCurrentQ(q => q + 1)} disabled={answers[currentQ] === undefined}>Next →</button>
                      ) : (
                        <button className="btn-primary btn-sm" onClick={handleSubmitExam} style={{ background: "var(--accent-green)" }}>Submit Exam ✓</button>
                      )}
                    </div>
                  </>
                )}
              </>
            ) : (
              /* Results Screen */
              <div style={{ textAlign: "center", padding: "1rem" }}>
                <div style={{ marginBottom: "1.5rem" }}>
                  {passed
                    ? <CheckCircle size={64} style={{ color: "var(--accent-green)", margin: "0 auto" }} />
                    : <XCircle size={64} style={{ color: "var(--accent-red)", margin: "0 auto" }} />
                  }
                </div>
                <h2 style={{ fontSize: "2rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "0.5rem" }}>
                  {passed ? "🎉 Congratulations!" : "Keep Practicing!"}
                </h2>
                <p style={{ color: "var(--text-secondary)", marginBottom: "2rem" }}>
                  {passed
                    ? "You passed! Your certificate has been unlocked."
                    : `You need ${activeExam.exam.passingScore}% to pass. Review the material and try again.`}
                </p>
                <div style={{ background: "var(--primary-dark)", borderRadius: "12px", padding: "2rem", marginBottom: "2rem" }}>
                  <div style={{ fontSize: "4rem", fontWeight: 900, color: passed ? "var(--accent-green)" : "var(--accent-red)" }}>{score}%</div>
                  <div style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Your Score · Passing: {activeExam.exam.passingScore}%</div>
                </div>
                <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
                  <button className="btn-outline" onClick={handleCloseExam}>Close</button>
                  {passed && <Link href="/dashboard/certificates" className="btn-primary"><Award size={16} style={{ marginRight: "0.5rem" }} /> View Certificate</Link>}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
