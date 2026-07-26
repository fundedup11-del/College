"use client";

/**
 * Owner's assignments workspace: create assignments and grade learner submissions.
 */
import React, { useEffect, useState, useCallback } from "react";
import { Plus, Trash2, ClipboardList, ChevronLeft, Loader2, Check, FileText } from "lucide-react";
import { supabase } from "@/lib/supabase";
import RichTextEditor from "@/components/RichTextEditor";
import type { AfterschoolAssignment, AfterschoolSubmission } from "@/lib/afterschool";

export default function AssignmentsManager({ afterschoolId, theme, showToast, uploadAsset }: { afterschoolId: string; theme: string; showToast: (m: string) => void; uploadAsset: (f: File) => Promise<string | null>; }) {
  const [assignments, setAssignments] = useState<AfterschoolAssignment[]>([]);
  const [selected, setSelected] = useState<AfterschoolAssignment | null>(null);
  const [subs, setSubs] = useState<AfterschoolSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", instructions: "", due_date: "", points: 100 });
  const [grades, setGrades] = useState<Record<string, { score: string; feedback: string }>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from("afterschool_assignments").select("*").eq("afterschool_id", afterschoolId).order("created_at", { ascending: false });
    setAssignments((data as AfterschoolAssignment[]) || []);
    setLoading(false);
  }, [afterschoolId]);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);

  const openAssignment = async (a: AfterschoolAssignment) => {
    setSelected(a);
    const { data } = await supabase.from("afterschool_submissions").select("*").eq("assignment_id", a.id).order("created_at", { ascending: true });
    const list = (data as AfterschoolSubmission[]) || [];
    setSubs(list);
    const g: Record<string, { score: string; feedback: string }> = {};
    list.forEach((s) => { g[s.id] = { score: s.score != null ? String(s.score) : "", feedback: s.feedback || "" }; });
    setGrades(g);
  };

  const createAssignment = async () => {
    if (!form.title.trim()) { showToast("Add an assignment title."); return; }
    setBusy(true);
    const { data, error } = await supabase.from("afterschool_assignments").insert({
      afterschool_id: afterschoolId, title: form.title.trim(), instructions: form.instructions || null,
      due_date: form.due_date ? new Date(form.due_date).toISOString() : null, points: form.points || 100,
    }).select().maybeSingle();
    setBusy(false);
    if (error) { showToast(error.message); return; }
    if (data) setAssignments((a) => [data as AfterschoolAssignment, ...a]);
    setForm({ title: "", instructions: "", due_date: "", points: 100 });
    showToast("Assignment created!");
  };

  const deleteAssignment = async (id: string) => {
    await supabase.from("afterschool_assignments").delete().eq("id", id);
    setAssignments((a) => a.filter((x) => x.id !== id));
  };

  const grade = async (s: AfterschoolSubmission) => {
    const g = grades[s.id] || { score: "", feedback: "" };
    const score = g.score === "" ? null : Math.max(0, Math.floor(Number(g.score)));
    const { error } = await supabase.from("afterschool_submissions").update({ score, feedback: g.feedback || null, graded: true, updated_at: new Date().toISOString() }).eq("id", s.id);
    if (error) { showToast(error.message); return; }
    setSubs((arr) => arr.map((x) => (x.id === s.id ? { ...x, score, feedback: g.feedback, graded: true } : x)));
    showToast(`Graded ${s.student_name || "learner"}.`);
  };

  if (loading) return <div style={{ display: "flex", justifyContent: "center", padding: "2rem", color: "var(--text-muted)" }}><Loader2 className="animate-spin" size={24} /></div>;

  if (selected) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <button className="btn-outline btn-sm" onClick={() => setSelected(null)} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><ChevronLeft size={14} /> All assignments</button>
        <h3 style={{ fontWeight: 800, color: "var(--text-main)" }}>{selected.title} — submissions ({subs.length})</h3>
        {subs.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>No submissions yet.</p>
        ) : subs.map((s) => (
          <div key={s.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1.1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <strong style={{ color: "var(--text-main)" }}>{s.student_name || "Learner"}</strong>
              {s.graded && <span className="badge badge-green">Graded: {s.score}/{selected.points || 100}</span>}
            </div>
            {s.content && <div className="lessonRichContent" style={{ fontSize: "0.9rem", margin: "0.6rem 0", padding: "0.75rem", background: "var(--primary-dark)", borderRadius: "8px" }} dangerouslySetInnerHTML={{ __html: s.content }} />}
            {s.file_url && <a href={s.file_url} target="_blank" rel="noreferrer" className="btn-outline btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", marginBottom: "0.6rem" }}><FileText size={14} /> Open file</a>}
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-end", flexWrap: "wrap" }}>
              <div>
                <label style={{ fontSize: "0.78rem", color: "var(--text-muted)", display: "block", marginBottom: "0.2rem" }}>Score / {selected.points || 100}</label>
                <input type="number" value={grades[s.id]?.score ?? ""} onChange={(e) => setGrades((g) => ({ ...g, [s.id]: { ...(g[s.id] || { feedback: "" }), score: e.target.value } }))} style={{ width: "90px", padding: "0.5rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }} />
              </div>
              <input placeholder="Feedback" value={grades[s.id]?.feedback ?? ""} onChange={(e) => setGrades((g) => ({ ...g, [s.id]: { ...(g[s.id] || { score: "" }), feedback: e.target.value } }))} style={{ flex: 1, minWidth: "160px", padding: "0.5rem 0.75rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)" }} />
              <button className="btn-primary btn-sm" onClick={() => grade(s)} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Check size={14} /> Save grade</button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
        <h3 style={{ fontWeight: 800, color: "var(--text-main)" }}>Create an assignment</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
          <input className="form-input" style={{ flex: "1 1 200px" }} placeholder="Assignment title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input type="datetime-local" className="form-input" style={{ flex: "1 1 150px" }} value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          <input type="number" className="form-input" style={{ flex: "1 1 110px" }} placeholder="Points" value={form.points} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} />
        </div>
        <RichTextEditor value={form.instructions} onChange={(html) => setForm({ ...form, instructions: html })} onImageUpload={uploadAsset} placeholder="Assignment instructions — what should learners do and submit?" />
        <button className="btn-primary" disabled={busy} onClick={createAssignment} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}><Plus size={16} /> Create assignment</button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {assignments.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", textAlign: "center", padding: "1.5rem" }}>No assignments yet.</p>
        ) : assignments.map((a) => (
          <div key={a.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem 1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
            <button onClick={() => openAssignment(a)} style={{ display: "flex", alignItems: "center", gap: "0.75rem", background: "none", border: "none", cursor: "pointer", textAlign: "left", flex: 1, minWidth: 0 }}>
              <span style={{ color: theme }}><ClipboardList size={18} /></span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{a.title}</div>
                <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>{a.due_date ? `Due ${new Date(a.due_date).toLocaleDateString()}` : "No due date"} · {a.points || 100} pts · View submissions →</div>
              </div>
            </button>
            <button className="btn-icon" title="Delete" onClick={() => deleteAssignment(a.id)} style={{ color: "var(--accent-red)" }}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
