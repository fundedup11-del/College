"use client";

/**
 * Peer review queue: pick a peer-reviewed assignment, review assigned submissions
 * against a score + comments, and submit. Requirements: 5.2, 5.3, 5.6
 */
import { useCallback, useEffect, useState } from "react";
import { Users, Send, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getReviewQueue, submitPeerReview, getReceivedReviews } from "@/lib/peerReview";

interface PeerAssignment {
  id: string;
  title: string;
  required: number;
}
interface QueueSubmission {
  id: string;
  studentName: string;
  content: string | null;
  fileUrl: string | null;
}
interface MyResult {
  id: string;
  assignment: string | null;
  score: number | null;
  feedback: string | null;
  reviews: { score: number | null; comments: string | null }[];
}

export default function PeerReviewsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<PeerAssignment[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [queue, setQueue] = useState<QueueSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [forms, setForms] = useState<Record<string, { scores: Record<string, number>; comments: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [myResults, setMyResults] = useState<MyResult[]>([]);

  // Multi-criteria rubric: each criterion is scored 0–100; the overall score is
  // the average across criteria (schema stores the breakdown in scores_json).
  const RUBRIC_CRITERIA = [
    { key: "content", label: "Content & Accuracy" },
    { key: "clarity", label: "Clarity & Structure" },
    { key: "originality", label: "Originality" },
    { key: "effort", label: "Effort & Completeness" },
  ];
  const defaultScores = (): Record<string, number> =>
    Object.fromEntries(RUBRIC_CRITERIA.map((c) => [c.key, 80]));
  const averageScore = (scores: Record<string, number>): number => {
    const vals = RUBRIC_CRITERIA.map((c) => scores[c.key] ?? 0);
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  };

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3000); };

  const loadMyResults = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("submissions")
      .select("id, assignment, score, feedback, graded")
      .eq("user_id", uid)
      .eq("graded", true);
    const rows = (data as { id: string; assignment: string | null; score: number | null; feedback: string | null }[]) || [];
    const withReviews = await Promise.all(
      rows.map(async (r) => ({
        id: r.id,
        assignment: r.assignment,
        score: r.score,
        feedback: r.feedback,
        reviews: await getReceivedReviews(supabase, r.id),
      }))
    );
    // Only show ones that actually received peer reviews.
    setMyResults(withReviews.filter((r) => r.reviews.length > 0));
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);
      if (user) void loadMyResults(user.id);
      const { data } = await supabase
        .from("assignments")
        .select("id, title, peer_reviews_required")
        .eq("peer_reviewed", true);
      const list = ((data as { id: string; title: string; peer_reviews_required: number | null }[]) || []).map((a) => ({
        id: a.id,
        title: a.title,
        required: a.peer_reviews_required ?? 3,
      }));
      setAssignments(list);
      if (list.length > 0) setSelected(list[0].id);
      setLoading(false);
    })();
  }, [loadMyResults]);

  const loadQueue = useCallback(async () => {
    if (!selected || !userId) return;
    setLoading(true);
    const assignment = assignments.find((a) => a.id === selected);
    const ids = await getReviewQueue(supabase, selected, userId, assignment?.required ?? 3);
    if (ids.length === 0) {
      setQueue([]);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("submissions")
      .select("id, student_name, student, content, file_url")
      .in("id", ids);
    const subs = ((data as { id: string; student_name: string | null; student: string | null; content: string | null; file_url: string | null }[]) || []).map((s) => ({
      id: s.id,
      studentName: s.student_name || s.student || "Anonymous",
      content: s.content,
      fileUrl: s.file_url,
    }));
    setQueue(subs);
    setLoading(false);
  }, [selected, userId, assignments]);

  useEffect(() => {
    (async () => { await loadQueue(); })();
  }, [loadQueue]);

  const submit = async (submissionId: string) => {
    if (!userId) return;
    const form = forms[submissionId] || { scores: defaultScores(), comments: "" };
    const overall = averageScore(form.scores);
    setBusy(submissionId);
    const res = await submitPeerReview(supabase, {
      submissionId,
      reviewerId: userId,
      score: overall,
      scores: form.scores,
      comments: form.comments,
    });
    if (res.ok) {
      const assignment = assignments.find((a) => a.id === selected);
      // Attempt to finalize grading once enough reviews exist.
      try {
        await fetch("/api/peer-reviews/finalize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ submissionId, required: assignment?.required ?? 3 }),
        });
      } catch {
        /* finalization is best-effort */
      }
      showToast("Review submitted. Thank you!");
      setQueue((q) => q.filter((s) => s.id !== submissionId));
    } else {
      showToast(res.error || "Could not submit review.");
    }
    setBusy(null);
  };

  return (
    <div style={{ maxWidth: "900px", margin: "0 auto" }}>
      {toast && (
        <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem" }}>{toast}</div>
      )}
      <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Users size={26} color="var(--accent-electric)" /> Peer Reviews
      </h1>
      <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", marginBottom: "1.5rem" }}>
        Review your peers&apos; submissions against the rubric. You can&apos;t review your own work.
      </p>

      {myResults.length > 0 && (
        <div style={{ marginBottom: "2rem" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.75rem" }}>Feedback on your work</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {myResults.map((r) => (
              <div key={r.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <strong style={{ color: "var(--text-main)" }}>{r.assignment || "Submission"}</strong>
                  <span className="badge badge-green">Score: {r.score ?? "—"} / 100</span>
                </div>
                {r.feedback && <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "0.5rem" }}>{r.feedback}</p>}
                <div style={{ marginTop: "0.5rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  {r.reviews.map((rv, i) => (
                    <div key={i} style={{ fontSize: "0.85rem", color: "var(--text-muted)", borderLeft: "3px solid var(--accent-electric)", paddingLeft: "0.6rem" }}>
                      <strong style={{ color: "var(--accent-electric)" }}>{rv.score ?? "—"}/100</strong>{rv.comments ? ` — ${rv.comments}` : ""}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {assignments.length === 0 && !loading ? (
        <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
          No peer-reviewed assignments are available right now.
        </div>
      ) : (
        <>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} style={{ padding: "0.7rem 1rem", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", marginBottom: "1.5rem", minWidth: "260px" }}>
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>{a.title}</option>
            ))}
          </select>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "3rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" /></div>
          ) : queue.length === 0 ? (
            <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
              Nothing to review right now. Check back later.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              {queue.map((s) => {
                const form = forms[s.id] || { scores: defaultScores(), comments: "" };
                const overall = averageScore(form.scores);
                return (
                  <div key={s.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1.25rem" }}>
                    <div style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem" }}>{s.studentName}</div>
                    {s.content && <p style={{ color: "var(--text-secondary)", whiteSpace: "pre-wrap", fontSize: "0.92rem" }}>{s.content}</p>}
                    {s.fileUrl && <a href={s.fileUrl} target="_blank" rel="noreferrer" className="btn-outline btn-sm" style={{ display: "inline-block", marginTop: "0.5rem" }}>Open submitted file</a>}

                    <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                      {RUBRIC_CRITERIA.map((crit) => {
                        const val = form.scores[crit.key] ?? 80;
                        return (
                          <div key={crit.key} style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                            <label style={{ fontSize: "0.83rem", color: "var(--text-muted)", fontWeight: 600, display: "flex", justifyContent: "space-between" }}>
                              <span>{crit.label}</span>
                              <strong style={{ color: "var(--accent-electric)" }}>{val}</strong>
                            </label>
                            <input
                              type="range" min={0} max={100} value={val}
                              onChange={(e) => setForms((f) => {
                                const prev = f[s.id] || { scores: defaultScores(), comments: "" };
                                return { ...f, [s.id]: { ...prev, scores: { ...prev.scores, [crit.key]: Number(e.target.value) } } };
                              })}
                            />
                          </div>
                        );
                      })}
                      <div style={{ fontSize: "0.9rem", color: "var(--text-main)", fontWeight: 700, borderTop: "1px solid var(--primary-border)", paddingTop: "0.6rem" }}>
                        Overall score: <span style={{ color: "var(--accent-electric)" }}>{overall}</span> / 100
                      </div>
                      <textarea
                        rows={3}
                        placeholder="Feedback for the author..."
                        value={form.comments}
                        onChange={(e) => setForms((f) => {
                          const prev = f[s.id] || { scores: defaultScores(), comments: "" };
                          return { ...f, [s.id]: { ...prev, comments: e.target.value } };
                        })}
                        style={{ width: "100%", padding: "0.65rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", boxSizing: "border-box" }}
                      />
                      <button className="btn-primary btn-sm" onClick={() => submit(s.id)} disabled={busy === s.id} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                        <Send size={14} /> {busy === s.id ? "Submitting..." : "Submit review"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
