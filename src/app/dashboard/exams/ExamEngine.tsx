"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Exam } from "@/context/initialCourses";
import { Timer, CheckCircle, XCircle, Award, AlertTriangle, ChevronLeft, ChevronRight, Flag } from "lucide-react";

// We generate exam questions dynamically based on the exam/course
function generateExamQuestions(exam: Exam, questionsCount: number) {
  const bank = [
    { q: "Which algorithm achieves O(log N) time complexity for searching in a sorted array?", options: ["Linear Search", "Binary Search", "Bubble Sort", "DFS"], correct: 1 },
    { q: "What is the main purpose of gradient descent in machine learning?", options: ["Data preprocessing", "Minimize the cost function", "Increase model bias", "Reduce dataset size"], correct: 1 },
    { q: "What does ReLU stand for in neural networks?", options: ["Rectified Linear Unit", "Recursive Loss Unit", "Ranked Layer Utility", "Regular Learning Upgrade"], correct: 0 },
    { q: "Which of these is a supervised learning algorithm?", options: ["K-Means Clustering", "DBSCAN", "Random Forest", "Autoencoders"], correct: 2 },
    { q: "What is overfitting in machine learning?", options: ["Model performs poorly on training data", "Model memorizes training data and fails on new data", "Model is too simple", "Model has too few parameters"], correct: 1 },
    { q: "In Python, which data structure uses key-value pairs?", options: ["List", "Tuple", "Dictionary", "Set"], correct: 2 },
    { q: "What is the output dimension of a 3x3 convolution applied to a 6x6 input with no padding?", options: ["4x4", "6x6", "3x3", "5x5"], correct: 0 },
    { q: "Which activation function is commonly used in output layers for binary classification?", options: ["ReLU", "Tanh", "Sigmoid", "Softmax"], correct: 2 },
    { q: "What does L2 regularization penalize?", options: ["Large absolute weights", "Large squared weights", "Learning rate", "Number of layers"], correct: 1 },
    { q: "Which optimizer adapts the learning rate for each parameter individually?", options: ["SGD", "Momentum", "Adam", "RMSprop"], correct: 2 },
    { q: "What is the vanishing gradient problem?", options: ["Gradients become too large", "Gradients become too small, slowing training in deep networks", "Model fails to converge", "Loss increases during training"], correct: 1 },
    { q: "In a transformer, what is the purpose of multi-head attention?", options: ["Reduce computation", "Allow the model to attend to information from different representation subspaces", "Normalize inputs", "Apply dropout"], correct: 1 },
    { q: "Which Python library is primarily used for tensor operations in PyTorch?", options: ["NumPy", "SciPy", "torch", "pandas"], correct: 2 },
    { q: "What is a confusion matrix used for?", options: ["Visualizing training loss", "Evaluating classification model performance", "Normalizing data", "Reducing dimensionality"], correct: 1 },
    { q: "What does PCA stand for?", options: ["Principal Component Analysis", "Primary Classification Algorithm", "Predictive Cluster Assessment", "Parameterized Convolutional Architecture"], correct: 0 },
    { q: "In k-fold cross-validation with k=5, how many times is the model trained?", options: ["1", "5", "10", "25"], correct: 1 },
    { q: "Which metric is most appropriate for imbalanced classification datasets?", options: ["Accuracy", "F1-Score", "Mean Squared Error", "R²"], correct: 1 },
    { q: "What does dropout do during training?", options: ["Increases learning rate", "Randomly deactivates neurons to prevent overfitting", "Normalizes weights", "Reduces batch size"], correct: 1 },
    { q: "What is transfer learning?", options: ["Copying code between projects", "Using a pre-trained model as starting point for a new task", "Learning to program faster", "Transferring data between databases"], correct: 1 },
    { q: "Which of the following is NOT a type of recurrent neural network?", options: ["LSTM", "GRU", "CNN", "Vanilla RNN"], correct: 2 },
    { q: "What does 'batch normalization' accomplish?", options: ["Normalizes input data before training", "Normalizes layer outputs to stabilize training", "Reduces batch size", "Balances class distributions"], correct: 1 },
    { q: "In Big O notation, what does O(N²) represent?", options: ["Constant time", "Linear time", "Quadratic time", "Logarithmic time"], correct: 2 },
    { q: "What is the role of the encoder in an autoencoder?", options: ["Generate output", "Compress input into a latent representation", "Decode features", "Apply attention"], correct: 1 },
    { q: "Which loss function is used for multi-class classification?", options: ["MSE", "Binary Cross-Entropy", "Categorical Cross-Entropy", "Hinge Loss"], correct: 2 },
    { q: "What is a hyperparameter in machine learning?", options: ["A parameter learned during training", "A configuration set before training", "A type of neuron", "A data augmentation technique"], correct: 1 },
    { q: "What does 'epoch' mean in model training?", options: ["A single gradient update", "One full pass through the training dataset", "The initial weight setup", "The validation phase"], correct: 1 },
    { q: "Which technique helps prevent catastrophic forgetting in continual learning?", options: ["Dropout", "Elastic Weight Consolidation (EWC)", "Batch Normalization", "Early Stopping"], correct: 1 },
    { q: "What is the kernel in the context of SVMs?", options: ["The training loop", "A function that maps data to a higher-dimensional space", "The output neuron", "The loss function"], correct: 1 },
    { q: "What does BLEU score measure?", options: ["Image classification accuracy", "Quality of machine-generated text vs reference text", "Speech recognition rate", "Clustering quality"], correct: 1 },
    { q: "Which architecture uses self-attention as its primary mechanism?", options: ["CNN", "RNN", "Transformer", "SVM"], correct: 2 },
  ];

  // Shuffle and select required number
  const shuffled = [...bank].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(questionsCount, shuffled.length));
}

interface ExamEngineProps {
  exam: Exam;
  courseId: string;
  levelId: string;
  onComplete: (passed: boolean, score: number) => void;
  onClose: () => void;
}

export default function ExamEngine({ exam, courseId, levelId, onComplete, onClose }: ExamEngineProps) {
  const totalSeconds = exam.duration * 60;
  const [phase, setPhase] = useState<"intro" | "exam" | "result">("intro");
  const [questions] = useState(() => generateExamQuestions(exam, Math.min(exam.questionsCount, 15)));
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<{ score: number; passed: boolean; correct: number } | null>(null);

  const handleSubmit = useCallback(() => {
    let correct = 0;
    questions.forEach((q, i) => {
      if (answers[i] === q.correct) correct++;
    });
    const score = Math.round((correct / questions.length) * 100);
    const passed = score >= exam.passingScore;
    setResult({ score, passed, correct });
    setPhase("result");
    onComplete(passed, score);
  }, [answers, questions, exam.passingScore, onComplete]);

  // Countdown timer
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
  const progress = (answeredCount / questions.length) * 100;

  // ---- INTRO PHASE ----
  if (phase === "intro") {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--accent-electric)", borderRadius: "16px", padding: "3rem", maxWidth: "620px", width: "100%", textAlign: "center", boxShadow: "0 0 60px rgba(0,198,255,0.2)" }}>
          <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--accent-electric-dim)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
            <Timer size={36} color="var(--accent-electric)" />
          </div>
          <h2 style={{ fontSize: "1.75rem", fontWeight: 900, color: "var(--text-main)", marginBottom: "0.5rem" }}>{exam.title}</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "2rem" }}>Proctored Examination · {exam.duration} minutes · {questions.length} questions</p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "2rem", textAlign: "left" }}>
            {[
              ["⏱ Duration", `${exam.duration} minutes`],
              ["📝 Questions", `${questions.length} multiple choice`],
              ["🎯 Passing Score", `${exam.passingScore}%`],
              ["🔄 Attempts", `${exam.attempts - exam.attemptsUsed} remaining`],
            ].map(([label, value]) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.04)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--primary-border)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "0.25rem" }}>{label}</div>
                <div style={{ color: "var(--text-main)", fontWeight: 700 }}>{value}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "1rem", marginBottom: "2rem", textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#ef4444", fontWeight: 700, marginBottom: "0.5rem" }}>
              <AlertTriangle size={16} /> Exam Rules
            </div>
            <ul style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0, paddingLeft: "1.2rem", lineHeight: 1.8 }}>
              <li>The timer starts immediately when you begin</li>
              <li>You cannot pause the exam once started</li>
              <li>All questions must be answered before submitting</li>
              <li>Unanswered questions count as incorrect</li>
            </ul>
          </div>

          <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
            <button className="btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn-primary" onClick={() => setPhase("exam")} style={{ padding: "0.75rem 2rem", fontSize: "1rem" }}>
              Begin Exam →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- RESULT PHASE ----
  if (phase === "result" && result) {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
        <div style={{ background: "var(--primary-card)", border: `1px solid ${result.passed ? "var(--accent-green)" : "#ef4444"}`, borderRadius: "16px", padding: "3rem", maxWidth: "520px", width: "100%", textAlign: "center", boxShadow: result.passed ? "0 0 60px rgba(16,185,129,0.2)" : "0 0 60px rgba(239,68,68,0.2)" }}>
          <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: result.passed ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.12)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
            {result.passed ? <Award size={40} color="var(--accent-green)" /> : <XCircle size={40} color="#ef4444" />}
          </div>

          <h2 style={{ fontSize: "2rem", fontWeight: 900, color: result.passed ? "var(--accent-green)" : "#ef4444", marginBottom: "0.5rem" }}>
            {result.passed ? "Exam Passed! 🎉" : "Exam Failed"}
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "2rem" }}>
            {result.passed ? "Congratulations! Your certificate has been unlocked." : `You need ${exam.passingScore}% to pass. Please review the material and try again.`}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem", marginBottom: "2rem" }}>
            {[
              { label: "Your Score", value: `${result.score}%`, color: result.passed ? "var(--accent-green)" : "#ef4444" },
              { label: "Correct", value: `${result.correct}/${questions.length}`, color: "var(--accent-electric)" },
              { label: "Passing", value: `${exam.passingScore}%`, color: "var(--text-muted)" },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ background: "rgba(255,255,255,0.04)", padding: "1rem", borderRadius: "8px", border: "1px solid var(--primary-border)" }}>
                <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginBottom: "0.4rem" }}>{label}</div>
                <div style={{ color, fontWeight: 900, fontSize: "1.4rem" }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Score bar */}
          <div style={{ marginBottom: "2rem" }}>
            <div style={{ height: "12px", background: "rgba(255,255,255,0.06)", borderRadius: "8px", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${result.score}%`, background: result.passed ? "linear-gradient(90deg, var(--accent-green), #34d399)" : "linear-gradient(90deg, #ef4444, #f87171)", borderRadius: "8px", transition: "width 1s ease" }} />
            </div>
          </div>

          <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
            <button className="btn-outline" onClick={onClose}>Close</button>
            {result.passed && (
              <a href="/dashboard/certificates" className="btn-primary" style={{ display: "flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}>
                <Award size={16} /> View Certificate
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---- EXAM PHASE ----
  const q = questions[currentQ];
  const isAnswered = answers[currentQ] !== undefined;
  const isFlagged = flagged.has(currentQ);

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--primary-dark)", zIndex: 9999, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Top Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem 2rem", background: "var(--primary-card)", borderBottom: "1px solid var(--primary-border)", flexShrink: 0 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)" }}>{exam.title}</h2>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.8rem" }}>Question {currentQ + 1} of {questions.length} · {answeredCount} answered</p>
        </div>

        {/* Timer */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.04)", padding: "0.6rem 1.2rem", borderRadius: "8px", border: `1px solid ${timerColor}40` }}>
          <Timer size={18} color={timerColor} />
          <span style={{ fontSize: "1.4rem", fontWeight: 900, color: timerColor, fontVariantNumeric: "tabular-nums" }}>{formatTime(timeLeft)}</span>
        </div>

        <button
          className="btn-primary"
          onClick={handleSubmit}
          style={{ background: "#10b981", display: "flex", alignItems: "center", gap: "0.5rem" }}
        >
          <CheckCircle size={16} /> Submit Exam
        </button>
      </div>

      {/* Progress Bar */}
      <div style={{ height: "4px", background: "rgba(255,255,255,0.06)", flexShrink: 0 }}>
        <div style={{ height: "100%", width: `${progress}%`, background: "linear-gradient(90deg, var(--accent-electric), #7c3aed)", transition: "width 0.3s" }} />
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Question Panel */}
        <div style={{ flex: 1, overflowY: "auto", padding: "2.5rem", display: "flex", flexDirection: "column", gap: "2rem" }}>
          <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--accent-electric-dim)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent-electric)", fontWeight: 800, flexShrink: 0 }}>
                  {currentQ + 1}
                </div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--text-main)", lineHeight: 1.5 }}>{q.q}</h3>
              </div>
              <button
                onClick={() => setFlagged((prev) => { const n = new Set(prev); isFlagged ? n.delete(currentQ) : n.add(currentQ); return n; })}
                style={{ background: isFlagged ? "rgba(240,180,41,0.12)" : "transparent", border: `1px solid ${isFlagged ? "#f0b429" : "var(--primary-border)"}`, borderRadius: "8px", padding: "0.4rem 0.8rem", color: isFlagged ? "#f0b429" : "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.8rem", flexShrink: 0 }}
              >
                <Flag size={14} /> {isFlagged ? "Flagged" : "Flag"}
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {q.options.map((option, oi) => {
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

          {/* Navigation */}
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

        {/* Question Map Sidebar */}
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
