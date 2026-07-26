"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Quiz, QuizQuestion, QuizResult } from "@/context/initialCourses";
import { Timer, AlertTriangle, CheckCircle, XCircle, ChevronLeft, ChevronRight, Flag } from "lucide-react";

interface Props {
  quiz: Quiz;
  moduleId: string;
  existingResult?: QuizResult;
  onComplete: (result: QuizResult) => void;
  onClose: () => void;
}

export default function QuizEngine({ quiz, moduleId, existingResult, onComplete, onClose }: Props) {
  const totalSeconds = (quiz.mins || 15) * 60;
  const [phase, setPhase] = useState<"intro" | "exam" | "result">("intro");
  
  const questions = React.useMemo(() => quiz.questions || [], [quiz.questions]);
  
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<QuizResult | null>(existingResult || null);

  const handleSubmit = useCallback(() => {
    let correct = 0;
    questions.forEach((q, i) => {
      if (answers[i] === q.correctAnswer) correct++;
    });
    
    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const passed = pct >= (quiz.passingScore ?? 80);
    
    const answersMap: Record<string, string | number | number[]> = {};
    questions.forEach((q, idx) => {
      const ans = answers[idx];
      if (ans !== undefined) answersMap[q.id] = ans;
    });

    const finalResult: QuizResult = {
      quizId: quiz.id,
      score: pct,
      passed,
      answers: answersMap,
      submittedAt: new Date().toISOString()
    };
    
    setResult(finalResult);
    setPhase("result");
    onComplete(finalResult);
  }, [answers, questions, quiz.passingScore, onComplete, quiz.id]);

  useEffect(() => {
    if (phase !== "exam") return;
    const t = setTimeout(() => {
      if (timeLeft <= 0) {
        handleSubmit();
        return;
      }
      setTimeLeft((s) => s - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [timeLeft, phase, handleSubmit]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const timerColor = timeLeft < 120 ? "#ef4444" : timeLeft < 300 ? "#f0b429" : "var(--accent-electric)";
  const answeredCount = Object.keys(answers).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  if (phase === "intro") {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--accent-electric)", borderRadius: "16px", padding: "3rem", maxWidth: "620px", width: "100%", textAlign: "center", boxShadow: "0 0 60px rgba(0,198,255,0.2)" }}>
          <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--accent-electric-dim)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
            <Timer size={36} color="var(--accent-electric)" />
          </div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "0.5rem" }}>{quiz.title}</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "2rem" }}>Module Quiz • {quiz.mins || 15} minutes • {questions.length} questions</p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "2rem", textAlign: "left" }}>
            {[
              ["⏱️ Duration", `${quiz.mins || 15} minutes`],
              ["📝 Questions", `${questions.length} multiple choice`],
              ["🎯 Passing Score", `${quiz.passingScore ?? 80}%`],
              ["🔄 Attempts", `Unlimited`],
            ].map(([label, value]) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.04)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--primary-border)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "0.25rem" }}>{label}</div>
                <div style={{ color: "var(--text-main)", fontWeight: 700 }}>{value}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "1rem", marginBottom: "2rem", textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#ef4444", fontWeight: 700, marginBottom: "0.5rem" }}>
              <AlertTriangle size={16} /> Quiz Rules
            </div>
            <ul style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0, paddingLeft: "1.2rem", lineHeight: 1.8 }}>
              <li>The timer starts immediately when you begin</li>
              <li>You cannot pause the quiz once started</li>
              <li>All questions must be answered before submitting</li>
              <li>Unanswered questions count as incorrect</li>
            </ul>
          </div>

          <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
            <button className="btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn-primary" onClick={() => setPhase("exam")} style={{ padding: "0.75rem 2rem", fontSize: "1rem" }} disabled={questions.length === 0}>
              {questions.length === 0 ? "No Questions Yet" : "Begin Quiz 🚀"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "result" && result) {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "var(--primary-card)", border: `1px solid ${result.passed ? "var(--accent-green)" : "#ef4444"}`, borderRadius: "16px", padding: "3rem", maxWidth: "520px", width: "100%", textAlign: "center", boxShadow: result.passed ? "0 0 60px rgba(16,185,129,0.2)" : "0 0 60px rgba(239,68,68,0.2)" }}>
          <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: result.passed ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem", color: result.passed ? "var(--accent-green)" : "#ef4444" }}>
            {result.passed ? <CheckCircle size={40} /> : <XCircle size={40} />}
          </div>
          <h2 style={{ fontSize: "2rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "0.5rem" }}>
            {result.passed ? "Quiz Passed!" : "Quiz Failed"}
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "2.5rem" }}>
            {result.passed ? "Excellent work! You have successfully completed this module quiz." : "You didn't reach the passing score this time. Review the material and try again."}
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: "2rem", marginBottom: "3rem" }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>Your Score</div>
              <div style={{ fontSize: "3rem", fontWeight: 900, color: result.passed ? "var(--accent-green)" : "#ef4444", lineHeight: 1 }}>{result.score}%</div>
            </div>
            <div style={{ width: "1px", background: "var(--primary-border)" }} />
            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>Required</div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-main)" }}>{quiz.passingScore ?? 80}%</div>
            </div>
          </div>

          <button className={result.passed ? "btn-primary" : "btn-outline"} onClick={onClose} style={{ width: "100%", padding: "1rem", fontSize: "1.05rem" }}>
            {result.passed ? "Continue Learning" : "Return to Module"}
          </button>
        </div>
      </div>
    );
  }

  const q = questions[currentQ];
  if (!q) return null;
  const isFlagged = flagged.has(currentQ);

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--bg-main)", zIndex: 9999, display: "flex", flexDirection: "column" }}>
      <div style={{ height: "70px", borderBottom: "1px solid var(--primary-border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 2rem", background: "var(--primary-card)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1.5rem" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, color: "var(--text-main)" }}>{quiz.title}</h2>
          <div style={{ width: "1px", height: "24px", background: "var(--primary-border)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
            <span style={{ fontWeight: 600, color: "var(--text-main)" }}>Question {currentQ + 1}</span> of {questions.length}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "2rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", background: "rgba(0,0,0,0.2)", padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid var(--primary-border)" }}>
            <Timer size={18} color={timerColor} />
            <span style={{ fontFamily: "monospace", fontSize: "1.1rem", fontWeight: 700, color: timerColor }}>
              {formatTime(timeLeft)}
            </span>
          </div>
          <button
            className="btn-primary"
            onClick={() => {
              if (window.confirm("Are you sure you want to submit your quiz? Unanswered questions will be marked incorrect.")) {
                handleSubmit();
              }
            }}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
          >
            <CheckCircle size={16} /> Submit Quiz
          </button>
        </div>
      </div>

      <div style={{ height: "4px", background: "rgba(255,255,255,0.06)", flexShrink: 0 }}>
        <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg, var(--accent-electric), #7c3aed)", transition: "width 0.3s" }} />
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        <div style={{ flex: 1, overflowY: "auto", padding: "2.5rem", display: "flex", flexDirection: "column", gap: "2rem" }}>
          <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--accent-electric-dim)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent-electric)", fontWeight: 800, flexShrink: 0 }}>
                  {currentQ + 1}
                </div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--text-main)", lineHeight: 1.5 }}>{q.question}</h3>
              </div>
              <button
                onClick={() => setFlagged((prev) => { const n = new Set(prev); isFlagged ? n.delete(currentQ) : n.add(currentQ); return n; })}
                style={{ background: isFlagged ? "rgba(240,180,41,0.12)" : "transparent", border: `1px solid ${isFlagged ? "#f0b429" : "var(--primary-border)"}`, borderRadius: "8px", padding: "0.4rem 0.8rem", color: isFlagged ? "#f0b429" : "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.8rem", flexShrink: 0 }}
              >
                <Flag size={14} /> {isFlagged ? "Flagged" : "Flag"}
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {(q.options || []).map((option, oi) => {
                const selected = answers[currentQ] === oi;
                return (
                  <button
                    key={oi}
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentQ]: oi }))}
                    style={{
                      display: "flex", alignItems: "center", gap: "1rem", padding: "1rem 1.25rem",
                      background: selected ? "var(--accent-electric-dim)" : "rgba(255,255,255,0.03)",
                      border: `2px solid ${selected ? "var(--accent-electric)" : "rgba(255,255,255,0.08)"}`,
                      borderRadius: "10px", cursor: "pointer", textAlign: "left",
                      color: selected ? "var(--accent-electric)" : "var(--text-secondary)",
                      transition: "all 0.15s", fontWeight: selected ? 600 : 400, fontSize: "0.95rem"
                    }}
                  >
                    <div style={{ width: "28px", height: "28px", borderRadius: "50%", border: `2px solid ${selected ? "var(--accent-electric)" : "rgba(255,255,255,0.2)"}`, display: "flex", alignItems: "center", justifyContent: "center", color: selected ? "var(--accent-electric)" : "var(--text-muted)", fontWeight: 700, fontSize: "0.85rem", flexShrink: 0, background: selected ? "var(--accent-electric-dim)" : "transparent" }}>
                      {String.fromCharCode(65 + oi)}
                    </div>
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button
              className="btn-outline"
              onClick={() => setCurrentQ((q) => Math.max(0, q - 1))}
              disabled={currentQ === 0}
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <ChevronLeft size={16} /> Previous
            </button>
            <button
              className="btn-primary"
              onClick={() => setCurrentQ((q) => Math.min(questions.length - 1, q + 1))}
              disabled={currentQ === questions.length - 1}
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div style={{ width: "220px", flexShrink: 0, padding: "1.5rem", borderLeft: "1px solid var(--primary-border)", overflowY: "auto", background: "rgba(0,0,0,0.2)" }}>
          <p style={{ color: "var(--text-muted)", fontSize: "0.75rem", fontWeight: 700, marginBottom: "1rem", letterSpacing: "0.08em" }}>QUESTION MAP</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.4rem", marginBottom: "1.5rem" }}>
            {questions.map((_, qi) => {
              const isAns = answers[qi] !== undefined;
              const isCurr = qi === currentQ;
              const isFl = flagged.has(qi);
              return (
                <button
                  key={qi}
                  onClick={() => setCurrentQ(qi)}
                  style={{
                    width: "100%", aspectRatio: "1", borderRadius: "6px",
                    border: `2px solid ${isCurr ? "var(--accent-electric)" : isFl ? "#f0b429" : isAns ? "var(--accent-green)" : "rgba(255,255,255,0.1)"}`,
                    background: isCurr ? "var(--accent-electric-dim)" : isFl ? "rgba(240,180,41,0.1)" : isAns ? "rgba(16,185,129,0.1)" : "transparent",
                    color: isCurr ? "var(--accent-electric)" : isFl ? "#f0b429" : isAns ? "var(--accent-green)" : "var(--text-muted)",
                    fontSize: "0.8rem", fontWeight: 700, cursor: "pointer"
                  }}
                >
                  {qi + 1}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(16,185,129,0.3)", border: "1px solid var(--accent-green)" }} /> Answered</div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(240,180,41,0.15)", border: "1px solid #f0b429" }} /> Flagged</div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(0,198,255,0.12)", border: "1px solid var(--accent-electric)" }} /> Current</div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><div style={{ width: "12px", height: "12px", borderRadius: "3px", background: "transparent", border: "1px solid rgba(255,255,255,0.12)" }} /> Unanswered</div>
          </div>

          <div style={{ marginTop: "1.5rem", padding: "0.75rem", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px solid var(--primary-border)" }}>
            <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginBottom: "0.25rem" }}>Progress</div>
            <div style={{ color: "var(--text-main)", fontSize: "1rem", fontWeight: 700 }}>{answeredCount} / {questions.length}</div>
            <div style={{ height: "4px", background: "rgba(255,255,255,0.06)", borderRadius: "4px", marginTop: "0.5rem", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg, var(--accent-electric), #7c3aed)", borderRadius: "4px" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
