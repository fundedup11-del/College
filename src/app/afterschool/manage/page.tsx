"use client";
/**
 * Afterschool Instructor Dashboard — Full Implementation
 * All 11 tabs: Overview · Members · Content · Assignments · Sessions · Timetable · Attendance · Analytics · AI Tools · Branding · Settings
 */
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Loader2, LayoutDashboard, Users, BookOpen, ClipboardList, Video,
  Calendar, CheckCircle, BarChart2, Palette, Settings, Plus, X,
  Trash2, Upload, AlertCircle, TrendingUp, Zap,
  ArrowLeft, FileText, Activity, Brain, Shield,
  Eye, Download, Sparkles, Send, Menu, MessageSquare,
  CheckCircle2, XCircle, Clock, AlertTriangle, Edit3,
  Link2, Star, Save, RefreshCw, UserCheck, UserX
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import RichTextEditor from "@/components/RichTextEditor";
import type {
  Afterschool, AfterschoolMember, AfterschoolPost, AfterschoolEvent,
  AfterschoolAssignment, AfterschoolSubmission, AfterschoolTimetable, AfterschoolAttendance
} from "@/lib/afterschool";
import { AFTERSCHOOL_CATEGORIES } from "@/lib/afterschool";

type Tab =
  | "overview" | "members" | "content" | "assignments" | "sessions"
  | "timetable" | "attendance" | "analytics" | "branding" | "settings"
  | "ai_tools" | "inbox";

// ── SVG CHARTS ────────────────────────────────────────────────────────────────

function BarChart({ data, height = 180, color = "#4f46e5" }: { data: { label: string; value: number }[]; height?: number; color?: string }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", height, gap: "0.6rem", padding: "0.5rem 0", width: "100%" }}>
      {data.map((d, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, minWidth: "28px" }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 700, color: "#6b7280", marginBottom: "0.3rem" }}>{d.value}</div>
          <div style={{ width: "100%", height: `${Math.max((d.value / max) * 100, 4)}%`, background: `linear-gradient(180deg, ${color}, ${color}88)`, borderRadius: "4px 4px 0 0", transition: "height 0.8s ease" }} />
          <div style={{ fontSize: "0.6rem", color: "#9ca3af", marginTop: "0.4rem", whiteSpace: "nowrap" }}>{d.label}</div>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ data, size = 160 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = Math.max(data.reduce((a, d) => a + d.value, 0), 1);
  const stroke = 22; const r = (size - stroke) / 2; const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", flexWrap: "wrap" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)", flexShrink: 0 }}>
        {data.map((d, i) => {
          const dash = (d.value / total) * circ; const cur = offset; offset -= dash;
          return <circle key={i} cx={size/2} cy={size/2} r={r} fill="none" stroke={d.color} strokeWidth={stroke} strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={cur} strokeLinecap="round" />;
        })}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {data.map((d, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: d.color, flexShrink: 0 }} />
            <span style={{ fontSize: "0.82rem", color: "#374151", fontWeight: 600 }}>{d.label}</span>
            <span style={{ fontSize: "0.82rem", fontWeight: 900, color: "#111", marginLeft: "auto" }}>{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── HELPERS ───────────────────────────────────────────────────────────────────

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────

export default function AfterschoolManage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState<Afterschool | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  // Data
  const [members, setMembers] = useState<AfterschoolMember[]>([]);
  const [posts, setPosts] = useState<AfterschoolPost[]>([]);
  const [events, setEvents] = useState<AfterschoolEvent[]>([]);
  const [assignments, setAssignments] = useState<AfterschoolAssignment[]>([]);
  const [submissions, setSubmissions] = useState<AfterschoolSubmission[]>([]);
  const [timetable, setTimetable] = useState<AfterschoolTimetable[]>([]);
  const [attendance, setAttendance] = useState<AfterschoolAttendance[]>([]);

  // Form states
  const [postForm, setPostForm] = useState({ type: "class", title: "", content: "", video_url: "", file_url: "", file_name: "" });
  const [eventForm, setEventForm] = useState({ title: "", description: "", starts_at: "", meeting_url: "" });
  const [assignForm, setAssignForm] = useState({ title: "", instructions: "", points: 100, due_date: "", type: "assignment", questions: [{ q: "", options: ["", "", "", ""], answerIdx: 0 }] });
  const [ttForm, setTtForm] = useState({ day_of_week: 1, start_time: "08:00", end_time: "09:00", subject: "", room: "", color: "#4f46e5" });
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState(0);
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [attendanceEventId, setAttendanceEventId] = useState<string>("");
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});
  const [uploadingFile, setUploadingFile] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiType, setAiType] = useState("quiz");
  const [memberSearch, setMemberSearch] = useState("");
  const [brandingForm, setBrandingForm] = useState<Partial<Afterschool>>({});
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { Promise.resolve().then(() => setMounted(true)); }, []);
  const formatDate = (dateStr: string | null | undefined) => mounted && dateStr ? new Date(dateStr).toLocaleDateString() : "";
  const formatDateTime = (dateStr: string | null | undefined) => mounted && dateStr ? new Date(dateStr).toLocaleString() : "";
  const formatDateTimeShort = (dateStr: string | null | undefined) => mounted && dateStr ? new Date(dateStr).toLocaleString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }) : "";

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ── LOAD DATA ────────────────────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { router.push("/login"); return; }

        const { data: s, error: se } = await supabase.from("afterschools").select("*").eq("owner_id", user.id).maybeSingle();
        if (se) { showToast(se.message, "error"); setLoading(false); return; }
        if (!s) { setLoading(false); return; }
        setSchool(s as Afterschool);
        setBrandingForm(s as Afterschool);

        const [{ data: m }, { data: p }, { data: e }, { data: a }, { data: sub }, { data: tt }, { data: att }, { data: msgs }] = await Promise.all([
          supabase.from("afterschool_members").select("*").eq("afterschool_id", s.id),
          supabase.from("afterschool_posts").select("*").eq("afterschool_id", s.id).order("created_at", { ascending: false }),
          supabase.from("afterschool_events").select("*").eq("afterschool_id", s.id).order("starts_at", { ascending: true }),
          supabase.from("afterschool_assignments").select("*").eq("afterschool_id", s.id).order("created_at", { ascending: false }),
          supabase.from("afterschool_submissions").select("*").eq("afterschool_id", s.id),
          supabase.from("afterschool_timetable").select("*").eq("afterschool_id", s.id).order("day_of_week").order("start_time"),
          supabase.from("afterschool_attendance").select("*").eq("afterschool_id", s.id),
          supabase.from("afterschool_messages").select("*").eq("afterschool_id", s.id).order("created_at", { ascending: true }),
        ]);
        setMembers((m as AfterschoolMember[]) || []);
        setPosts((p as AfterschoolPost[]) || []);
        setEvents((e as AfterschoolEvent[]) || []);
        setAssignments((a as AfterschoolAssignment[]) || []);
        setSubmissions((sub as AfterschoolSubmission[]) || []);
        setTimetable((tt as AfterschoolTimetable[]) || []);
        setAttendance((att as AfterschoolAttendance[]) || []);
        setMessages(msgs || []);
      } catch (err: any) {
        showToast(err?.message || "Failed to load", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  // ── ACTIONS ───────────────────────────────────────────────────────────────────

  const setMemberStatus = async (m: AfterschoolMember, status: "approved" | "rejected") => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/afterschool/approve-member", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ memberId: m.id, status }),
    });
    const d = await res.json();
    if (!res.ok) { showToast(d.error || "Could not update.", "error"); return; }
    setMembers(arr => arr.map(x => x.id === m.id ? { ...x, status } : x));
    showToast(status === "approved" ? "Student approved ✓" : "Request declined.");
  };

  const removeMember = async (m: AfterschoolMember) => {
    if (!confirm(`Remove ${m.student_name || "this student"}?`)) return;
    const { error } = await supabase.from("afterschool_members").delete().eq("id", m.id);
    if (error) { showToast(error.message, "error"); return; }
    setMembers(arr => arr.filter(x => x.id !== m.id));
    showToast("Student removed.");
  };

  const uploadMaterial = async (file: File): Promise<string | null> => {
    setUploadingFile(true);
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `afterschool/materials/${Date.now()}_${Math.random().toString(36).slice(2)}_${safe}`;
      const { error } = await supabase.storage.from("course_assets").upload(path, file, { upsert: true });
      if (error) { showToast(error.message, "error"); return null; }
      return supabase.storage.from("course_assets").getPublicUrl(path).data.publicUrl;
    } catch { showToast("Upload failed.", "error"); return null; }
    finally { setUploadingFile(false); }
  };

  const handleFileAttach = async (file: File) => {
    const url = await uploadMaterial(file);
    if (url) { setPostForm(f => ({ ...f, file_url: url, file_name: file.name })); showToast("File attached."); }
  };

  const addPost = async () => {
    if (!school || !postForm.title.trim()) { showToast("Add a title.", "error"); return; }
    setBusy(true);
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/afterschool/post", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ afterschoolId: school.id, type: postForm.type, title: postForm.title.trim(), content: postForm.content || null, video_url: postForm.video_url || null, file_url: postForm.file_url || null, file_name: postForm.file_name || null }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) { showToast(d.error || "Could not publish.", "error"); return; }
    if (d.post) setPosts(p => [d.post as AfterschoolPost, ...p]);
    setPostForm({ type: "class", title: "", content: "", video_url: "", file_url: "", file_name: "" });
    showToast(d.notified > 0 ? `Published — ${d.notified} student(s) notified!` : "Published!");
  };

  const deletePost = async (id: string) => {
    if (!confirm("Delete this post?")) return;
    const { error } = await supabase.from("afterschool_posts").delete().eq("id", id);
    if (error) { showToast(error.message, "error"); return; }
    setPosts(p => p.filter(x => x.id !== id));
    showToast("Deleted.");
  };

  const addEvent = async () => {
    if (!school || !eventForm.title.trim()) { showToast("Add a session title.", "error"); return; }
    setBusy(true);
    const { data, error } = await supabase.from("afterschool_events").insert({
      afterschool_id: school.id, title: eventForm.title.trim(),
      description: eventForm.description.trim() || null,
      starts_at: eventForm.starts_at ? new Date(eventForm.starts_at).toISOString() : null,
      meeting_url: eventForm.meeting_url.trim() || null,
    }).select().maybeSingle();
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    if (data) setEvents(e => [...e, data as AfterschoolEvent].sort((a, b) => (a.starts_at || "").localeCompare(b.starts_at || "")));
    setEventForm({ title: "", description: "", starts_at: "", meeting_url: "" });
    showToast("Session scheduled!");
  };

  const deleteEvent = async (id: string) => {
    if (!confirm("Delete this session?")) return;
    const { error } = await supabase.from("afterschool_events").delete().eq("id", id);
    if (error) { showToast(error.message, "error"); return; }
    setEvents(e => e.filter(x => x.id !== id));
    showToast("Session removed.");
  };

  const addAssignment = async () => {
    if (!school || !assignForm.title.trim()) { showToast("Add a title.", "error"); return; }
    if (assignForm.type === "quiz" && (!assignForm.questions?.length || !assignForm.questions[0].q.trim())) {
      showToast("Add at least one question.", "error"); return;
    }
    setBusy(true);
    const { data, error } = await supabase.from("afterschool_assignments").insert({
      afterschool_id: school.id,
      title: assignForm.title.trim(),
      instructions: assignForm.instructions.trim() || null,
      due_date: assignForm.due_date ? new Date(assignForm.due_date).toISOString() : null,
      points: assignForm.points,
      type: assignForm.type,
      quiz_data_json: assignForm.type === "quiz" ? assignForm.questions : null,
    }).select().maybeSingle();
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    if (data) setAssignments(a => [data as AfterschoolAssignment, ...a]);
    setAssignForm({ title: "", instructions: "", points: 100, due_date: "", type: "assignment", questions: [{ q: "", options: ["", "", "", ""], answerIdx: 0 }] });
    showToast(assignForm.type === "quiz" ? "Quiz published! Students can take it now." : "Assignment created!");
  };

  const deleteAssignment = async (id: string) => {
    if (!confirm("Delete this assignment?")) return;
    const { error } = await supabase.from("afterschool_assignments").delete().eq("id", id);
    if (error) { showToast(error.message, "error"); return; }
    setAssignments(a => a.filter(x => x.id !== id));
    showToast("Assignment deleted.");
  };

  const gradeSubmission = async () => {
    if (!gradingId) return;
    setBusy(true);
    const { data, error } = await supabase.from("afterschool_submissions")
      .update({ score: gradeScore, feedback: gradeFeedback || null, graded: true })
      .eq("id", gradingId).select().maybeSingle();
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    if (data) setSubmissions(s => s.map(x => x.id === gradingId ? data as AfterschoolSubmission : x));
    setGradingId(null); setGradeScore(0); setGradeFeedback("");
    showToast("Grade saved!");
  };

  const addTimetableSlot = async () => {
    if (!school || !ttForm.subject.trim()) { showToast("Add a subject.", "error"); return; }
    setBusy(true);
    const { data, error } = await supabase.from("afterschool_timetable").insert({
      afterschool_id: school.id, day_of_week: ttForm.day_of_week,
      start_time: ttForm.start_time, end_time: ttForm.end_time,
      subject: ttForm.subject.trim(), room: ttForm.room.trim() || null, color: ttForm.color,
    }).select().maybeSingle();
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    if (data) setTimetable(t => [...t, data as AfterschoolTimetable].sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)));
    setTtForm(f => ({ ...f, subject: "", room: "" }));
    showToast("Slot added!");
  };

  const deleteTimetableSlot = async (id: string) => {
    const { error } = await supabase.from("afterschool_timetable").delete().eq("id", id);
    if (error) { showToast(error.message, "error"); return; }
    setTimetable(t => t.filter(x => x.id !== id));
    showToast("Slot removed.");
  };

  const submitAttendance = async () => {
    if (!school || !attendanceEventId || Object.keys(attendanceMap).length === 0) {
      showToast("Select a session and mark students.", "error"); return;
    }
    setBusy(true);
    const rows = Object.entries(attendanceMap).map(([student_id, status]) => ({
      afterschool_id: school.id, event_id: attendanceEventId, student_id,
      status, marked_at: new Date().toISOString(),
    }));
    // Upsert by (event_id, student_id)
    const { error } = await supabase.from("afterschool_attendance").upsert(rows, { onConflict: "event_id,student_id" });
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    // Refresh
    const { data: att } = await supabase.from("afterschool_attendance").select("*").eq("afterschool_id", school.id);
    setAttendance((att as AfterschoolAttendance[]) || []);
    setAttendanceMap({});
    showToast("Attendance saved!");
  };

  const saveBranding = async () => {
    if (!school) return;
    setBusy(true);
    const { error } = await supabase.from("afterschools").update({
      name: brandingForm.name, tagline: brandingForm.tagline, about: brandingForm.about,
      category: brandingForm.category, theme_color: brandingForm.theme_color,
      banner_url: brandingForm.banner_url, logo_url: brandingForm.logo_url,
    }).eq("id", school.id);
    setBusy(false);
    if (error) { showToast(error.message, "error"); return; }
    setSchool(s => s ? { ...s, ...brandingForm } as Afterschool : s);
    showToast("Changes saved!");
  };

  const deleteSchool = async () => {
    if (!school || !confirm(`Permanently delete "${school.name}"? This cannot be undone.`)) return;
    setBusy(true);
    await supabase.from("afterschools").delete().eq("id", school.id);
    setBusy(false);
    router.push("/afterschool");
  };

  const generateAiContent = async () => {
    if (!aiPrompt.trim()) { showToast("Describe what you want to generate.", "error"); return; }
    setAiGenerating(true);
    setAiResponse("");
    try {
      // Template-based AI generation (no external API needed)
      await new Promise(r => setTimeout(r, 1200));
      const templates: Record<string, string> = {
        quiz: `# Quiz: ${aiPrompt}\n\n**Question 1:** What is the main concept described in "${aiPrompt}"?\n- A) Option one\n- B) Option two  \n- C) Option three ✓\n- D) Option four\n\n**Question 2:** Which of the following best explains this topic?\n- A) Incorrect answer\n- B) Correct answer ✓\n- C) Partly correct\n- D) Not relevant\n\n**Question 3:** True or False: This concept applies in real-world scenarios.\n**Answer:** True\n\n**Question 4:** Briefly explain how you would apply this in practice.\n*(Open-ended — accept thoughtful responses)*\n\n**Question 5:** Which example best demonstrates the concept?\n- A) Real example ✓\n- B) Unrelated example\n- C) Counterexample\n- D) Partial example\n\n---\n*Total: 5 questions · Suggested time: 15 minutes*`,
        "lesson plan": `# Lesson Plan: ${aiPrompt}\n\n**Grade Level:** High School | **Duration:** 60 minutes\n\n## Learning Objectives\nBy the end of this lesson, students will be able to:\n1. Define and explain the key concepts of ${aiPrompt}\n2. Apply these concepts through practical examples\n3. Evaluate real-world scenarios using the knowledge gained\n\n## Materials Needed\n- Whiteboard/projector\n- Handouts (provided)\n- Student notebooks\n\n## Lesson Structure\n\n### Warm-Up (10 min)\nBegin with a quick review question: *"What do you already know about ${aiPrompt}?"*\nTake 3-4 student responses.\n\n### Direct Instruction (20 min)\nPresent the main concepts with examples. Use visual aids.\n\n### Guided Practice (15 min)\nWork through practice problems together as a class.\n\n### Independent Practice (10 min)\nStudents complete 3-5 problems on their own.\n\n### Wrap-Up & Exit Ticket (5 min)\nAsk: *"Name one thing you learned today."*\n\n## Assessment\n- Participation during discussion\n- Independent practice accuracy\n- Homework assignment (if applicable)\n\n---\n*Adapt timing based on your class pace.*`,
        "grading rubric": `# Grading Rubric: ${aiPrompt}\n\n| Criteria | Excellent (4) | Good (3) | Satisfactory (2) | Needs Improvement (1) |\n|----------|--------------|----------|------------------|-----------------------|\n| **Understanding** | Deep understanding of all concepts | Understands most concepts | Basic understanding | Limited understanding |\n| **Accuracy** | No errors | 1-2 minor errors | Some errors present | Many errors |\n| **Completeness** | All parts addressed thoroughly | Most parts addressed | Some parts missing | Many parts missing |\n| **Communication** | Clear, professional, well-organized | Mostly clear | Somewhat unclear | Difficult to follow |\n| **Creativity/Effort** | Goes beyond expectations | Meets expectations | Minimal effort | Below expectations |\n\n**Scoring:**\n- 16-20 points = A (Excellent)\n- 12-15 points = B (Good)\n- 8-11 points = C (Satisfactory)\n- Below 8 = D/F (Needs Improvement)\n\n---\n*Total possible: 20 points*`,
      };
      setAiResponse(templates[aiType] || templates["quiz"]);
      showToast("Content generated!");
    } catch (err: any) {
      showToast("Generation failed. Try again.", "error");
    } finally {
      setAiGenerating(false);
    }
  };

  const sendDirectMessage = async () => {
    if (!newMessage.trim() || !school || !activeStudentId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("afterschool_messages").insert({
      afterschool_id: school.id,
      sender_id: user.id,
      sender_name: "Instructor",
      receiver_id: activeStudentId,
      content: newMessage.trim()
    });
    if (error) { showToast(error.message, "error"); return; }
    setMessages(m => [...m, { id: Date.now().toString(), sender_id: user.id, sender_name: "Instructor", receiver_id: activeStudentId, content: newMessage.trim(), created_at: new Date().toISOString() }]);
    setNewMessage("");
  };

  // ── DERIVED STATE ─────────────────────────────────────────────────────────────

  if (loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8f9fc" }}>
      <Loader2 className="animate-spin" size={36} color="#4f46e5" />
    </div>
  );

  if (!school) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8f9fc" }}>
      <div style={{ textAlign: "center", padding: "2rem" }}>
        <div style={{ width: 100, height: 100, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
          <LayoutDashboard size={40} color="#9ca3af" />
        </div>
        <h1 style={{ fontSize: "1.8rem", fontWeight: 900, color: "#111", marginBottom: "0.5rem" }}>No afterschool yet</h1>
        <p style={{ color: "#6b7280", marginBottom: "2rem" }}>Create your own school and start teaching.</p>
        <Link href="/afterschool" className="btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
          <Plus size={18} /> Create Afterschool
        </Link>
      </div>
    </div>
  );

  const theme = school.theme_color || "#4f46e5";
  const pending = members.filter(m => m.status === "pending");
  const approved = members.filter(m => m.status === "approved");
  const ungraded = submissions.filter(s => !s.graded);
  const avgGrade = submissions.filter(s => s.graded && s.score !== null).length > 0
    ? Math.round(submissions.filter(s => s.graded).reduce((a, c) => a + (c.score || 0), 0) / submissions.filter(s => s.graded).length)
    : 0;

  const navGroups = [
    { title: "Dashboard", items: [{ id: "overview", icon: <LayoutDashboard size={17} />, label: "Overview" }] },
    {
      title: "Manage", items: [
        { id: "members", icon: <Users size={17} />, label: "Students", badge: pending.length || 0 },
        { id: "content", icon: <BookOpen size={17} />, label: "Classes & Posts" },
        { id: "assignments", icon: <ClipboardList size={17} />, label: "Assignments", badge: ungraded.length || 0 },
        { id: "sessions", icon: <Video size={17} />, label: "Live Sessions" },
        { id: "timetable", icon: <Calendar size={17} />, label: "Timetable" },
      ]
    },
    {
      title: "Insights", items: [
        { id: "inbox", icon: <MessageSquare size={17} />, label: "Inbox" },
        { id: "attendance", icon: <CheckCircle size={17} />, label: "Attendance" },
        { id: "analytics", icon: <BarChart2 size={17} />, label: "Analytics" },
      ]
    },
    {
      title: "Tools", items: [
        { id: "ai_tools", icon: <Sparkles size={17} />, label: "AI Teacher Tools" },
        { id: "branding", icon: <Palette size={17} />, label: "Customization" },
        { id: "settings", icon: <Settings size={17} />, label: "Settings" },
      ]
    },
  ];

  const inputStyle: React.CSSProperties = { width: "100%", padding: "0.75rem 1rem", border: "1px solid #d1d5db", borderRadius: "8px", fontSize: "0.9rem", outline: "none", color: "#111", background: "#fff", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#374151", marginBottom: "0.4rem" };
  const cardStyle: React.CSSProperties = { background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" };
  const sectionTitle: React.CSSProperties = { fontSize: "1.5rem", fontWeight: 900, color: "#111", marginBottom: "0.4rem", letterSpacing: "-0.02em" };
  const sectionSub: React.CSSProperties = { color: "#6b7280", fontSize: "0.92rem", marginBottom: "1.75rem" };

  // ── RENDER ────────────────────────────────────────────────────────────────────

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#f8f9fc" }}>
      <style>{`
        .mgmt-sidebar { background: #1a1d2e; }
        .mgmt-nav { transition: all .15s; cursor: pointer; border: none; background: none; width: 100%; text-align: left; display: flex; align-items: center; gap: 0.65rem; padding: 0.6rem 1rem; font-size: 0.87rem; color: #9ba3b8; border-radius: 7px; margin-bottom: 2px; border-left: 3px solid transparent; }
        .mgmt-nav:hover { background: rgba(255,255,255,0.07) !important; color: #fff !important; }
        .mgmt-nav.active { background: ${theme}22 !important; color: #fff !important; font-weight: 700; border-left-color: ${theme}; }
        .mgmt-hdr { font-size: 0.68rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; padding: 1rem 1rem 0.35rem; }
        .mgmt-row { transition: background .12s; }
        .mgmt-row:hover { background: #f9fafb !important; }
        @keyframes fadein { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        .as-sec { animation: fadein 0.3s ease; }
        .manage-input:focus { border-color: ${theme} !important; box-shadow: 0 0 0 2px ${theme}22; }
        .mgmt-sidebar-backdrop { display: none; }
        @media(max-width:768px) {
          .mgmt-sidebar { position: fixed; z-index: 400; height: 100vh; top: 0; left: 0; box-shadow: 4px 0 24px rgba(0,0,0,0.5); }
          .mgmt-sidebar-backdrop { display: block; }
          .mgmt-main { padding: 1rem !important; }
          .grid-layout { grid-template-columns: 1fr !important; }
          .hide-on-mobile { display: none; }
        }
      `}</style>

      {/* TOAST */}
      {toast && (
        <div style={{ position: "fixed", bottom: "24px", right: "24px", background: toast.type === "error" ? "#ef4444" : "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", maxWidth: "360px", boxShadow: "0 8px 32px rgba(0,0,0,0.35)", display: "flex", alignItems: "center", gap: "0.75rem" }}>
          {toast.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          {toast.msg}
        </div>
      )}

      {/* GRADING MODAL */}
      {gradingId && (() => {
        const sub = submissions.find(s => s.id === gradingId);
        if (!sub) return null;
        const assign = assignments.find(a => a.id === sub.assignment_id);
        return (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }} onClick={() => setGradingId(null)}>
            <div style={{ ...cardStyle, width: "100%", maxWidth: "560px", padding: "2rem" }} onClick={e => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
                <div>
                  <h3 style={{ fontSize: "1.25rem", fontWeight: 900, color: "#111" }}>Grade Submission</h3>
                  <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>{sub.student_name} · {assign?.title}</p>
                </div>
                <button onClick={() => setGradingId(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b7280" }}><X size={22} /></button>
              </div>
              {sub.content && (
                <div style={{ background: "#f8f9fc", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "1rem", marginBottom: "1.5rem", fontSize: "0.9rem", color: "#374151", lineHeight: 1.6, maxHeight: "200px", overflowY: "auto" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", marginBottom: "0.5rem", textTransform: "uppercase" }}>Student Answer</div>
                  {sub.content}
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                <div>
                  <label style={labelStyle}>Score (0–{assign?.points || 100})</label>
                  <input type="number" min={0} max={assign?.points || 100} value={gradeScore} onChange={e => setGradeScore(Number(e.target.value))} style={inputStyle} className="manage-input" />
                </div>
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <div style={{ background: gradeScore >= 70 ? "#d1fae5" : "#fee2e2", color: gradeScore >= 70 ? "#059669" : "#dc2626", fontWeight: 900, fontSize: "2rem", borderRadius: "10px", padding: "0.6rem 1.5rem", width: "100%", textAlign: "center" }}>
                    {gradeScore}%
                  </div>
                </div>
              </div>
              <div style={{ marginBottom: "1.5rem" }}>
                <label style={labelStyle}>Feedback for student</label>
                <textarea value={gradeFeedback} onChange={e => setGradeFeedback(e.target.value)} rows={3} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} placeholder="Great effort! You could improve by..." className="manage-input" />
              </div>
              <div style={{ display: "flex", gap: "1rem" }}>
                <button className="btn-primary" onClick={gradeSubmission} disabled={busy} style={{ flex: 1, justifyContent: "center", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save Grade
                </button>
                <button className="btn-outline" onClick={() => setGradingId(null)} style={{ flex: 1 }}>Cancel</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TOP BAR */}
      <header style={{ position: "sticky", top: 0, zIndex: 200, height: "auto", minHeight: "56px", background: "#1a1d2e", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: "0.85rem", padding: "0.5rem 1.1rem", flexShrink: 0, flexWrap: "wrap" }}>
        <button onClick={() => setSidebarOpen(v => !v)} style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: "8px", color: "#fff", cursor: "pointer", padding: "0.4rem 0.5rem", display: "inline-flex" }}><Menu size={19} /></button>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: school.logo_url ? undefined : theme, backgroundImage: school.logo_url ? `url(${school.logo_url})` : undefined, backgroundSize: "cover", backgroundPosition: "center", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "0.9rem", flexShrink: 0, border: `2px solid ${theme}55` }}>
            {!school.logo_url && school.name.charAt(0)}
          </div>
          <span style={{ color: "#fff", fontWeight: 800, fontSize: "0.95rem" }}>{school.name}</span>
          <span style={{ fontSize: "0.65rem", fontWeight: 800, background: school.status === "approved" ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.2)", color: school.status === "approved" ? "#10b981" : "#f59e0b", padding: "0.2rem 0.6rem", borderRadius: "999px", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            {school.status === "approved" ? "Live" : school.status}
          </span>
        </div>
        <div style={{ flex: 1 }} />
        <Link href={`/afterschool/${school.slug}`} style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.82rem", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem", fontWeight: 600 }}><Eye size={14} /> <span className="hide-on-mobile">Student View</span></Link>
        <Link href="/dashboard" style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.82rem", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem", fontWeight: 600, marginLeft: "1rem" }}><ArrowLeft size={14} /> <span className="hide-on-mobile">Dashboard</span></Link>
      </header>

      {/* BODY */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
        {/* MOBILE BACKDROP */}
        {sidebarOpen && (
          <div 
            className="mgmt-sidebar-backdrop"
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 399 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
        {/* SIDEBAR */}
        <aside className="mgmt-sidebar" style={{ width: sidebarOpen ? "230px" : "0", minWidth: sidebarOpen ? "230px" : "0", overflow: "hidden", transition: "width .22s ease, min-width .22s ease", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ padding: "0.5rem 0.5rem 1.5rem", overflowY: "auto", flex: 1 }}>
            {navGroups.map((g, i) => (
              <div key={i} style={{ marginBottom: "0.5rem" }}>
                <div className="mgmt-hdr">{g.title}</div>
                {g.items.map((item: any) => (
                  <button key={item.id} className={`mgmt-nav ${tab === item.id ? "active" : ""}`} onClick={() => setTab(item.id)}>
                    <span style={{ flexShrink: 0 }}>{item.icon}</span>
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge > 0 && <span style={{ background: "#ef4444", color: "#fff", fontSize: "0.62rem", fontWeight: 800, borderRadius: "999px", padding: "0.1rem 0.4rem", minWidth: "16px", textAlign: "center" }}>{item.badge}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="mgmt-main" style={{ flex: 1, overflowY: "auto", padding: "2rem 2.5rem", minWidth: 0 }}>

          {/* ══════════════════════ OVERVIEW ══════════════════════ */}
          {tab === "overview" && (
            <div style={{ maxWidth: "1000px" }} className="as-sec">
              <div style={{ position: "relative", overflow: "hidden", borderRadius: "20px", background: `linear-gradient(135deg, ${theme} 0%, ${theme}cc 100%)`, padding: "2rem 2.5rem", marginBottom: "1.5rem", color: "#fff" }}>
                <div style={{ position: "absolute", right: "-60px", top: "-60px", width: "220px", height: "220px", borderRadius: "50%", background: "rgba(255,255,255,0.08)", pointerEvents: "none" }} />
                <div style={{ fontSize: "0.75rem", fontWeight: 800, opacity: 0.8, marginBottom: "0.4rem", letterSpacing: "0.06em", textTransform: "uppercase" }}>Instructor Dashboard</div>
                <h1 style={{ fontSize: "1.8rem", fontWeight: 900, marginBottom: "0.3rem", letterSpacing: "-0.02em" }}>{school.name}</h1>
                <p style={{ opacity: 0.85, fontSize: "0.95rem" }}>{school.tagline || "Manage your afterschool program"}</p>
                {pending.length > 0 && (
                  <button onClick={() => setTab("members")} style={{ marginTop: "1rem", background: "rgba(255,255,255,0.2)", border: "1px solid rgba(255,255,255,0.4)", borderRadius: "8px", color: "#fff", padding: "0.5rem 1rem", cursor: "pointer", fontWeight: 700, fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                    <AlertCircle size={16} /> {pending.length} student{pending.length > 1 ? "s" : ""} awaiting approval
                  </button>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
                {[
                  { icon: <Users size={22} />, label: "Enrolled", value: approved.length, color: theme, bg: `${theme}15` },
                  { icon: <BookOpen size={22} />, label: "Classes", value: posts.filter(p => p.type === "class").length, color: "#10b981", bg: "#d1fae5" },
                  { icon: <ClipboardList size={22} />, label: "Assignments", value: assignments.length, color: "#f59e0b", bg: "#fef3c7" },
                  { icon: <Video size={22} />, label: "Sessions", value: events.length, color: "#8b5cf6", bg: "#ede9fe" },
                  { icon: <FileText size={22} />, label: "Submissions", value: submissions.length, color: "#ef4444", bg: "#fee2e2" },
                ].map((c, i) => (
                  <div key={i} style={{ ...cardStyle, padding: "1.25rem", display: "flex", alignItems: "center", gap: "1rem" }}>
                    <span style={{ width: "48px", height: "48px", borderRadius: "12px", background: c.bg, color: c.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{c.icon}</span>
                    <div><div style={{ fontSize: "1.5rem", fontWeight: 900, color: c.color, lineHeight: 1 }}>{c.value}</div><div style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: "0.2rem", fontWeight: 600 }}>{c.label}</div></div>
                  </div>
                ))}
              </div>

              <div className="grid-layout" style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "1.5rem", alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  <div style={{ ...cardStyle, padding: "1.5rem" }}>
                    <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "1.1rem" }}><Zap size={18} color={theme} /> Quick Actions</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.75rem" }}>
                      {[
                        { label: "Post a class", icon: <Plus size={16} />, action: () => setTab("content"), color: theme },
                        { label: "Create assignment", icon: <ClipboardList size={16} />, action: () => setTab("assignments"), color: "#f59e0b" },
                        { label: "Schedule session", icon: <Calendar size={16} />, action: () => setTab("sessions"), color: "#8b5cf6" },
                        { label: "AI Teacher Tools", icon: <Sparkles size={16} />, action: () => setTab("ai_tools"), color: "#10b981" },
                      ].map((btn, i) => (
                        <button key={i} onClick={btn.action} style={{ background: "#f8f9fc", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "0.85rem", display: "flex", flexDirection: "column", gap: "0.5rem", alignItems: "flex-start", cursor: "pointer", transition: "all .15s" }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = btn.color; e.currentTarget.style.background = "#fff"; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = "#e5e7eb"; e.currentTarget.style.background = "#f8f9fc"; }}>
                          <span style={{ background: `${btn.color}15`, color: btn.color, padding: "0.3rem", borderRadius: "8px" }}>{btn.icon}</span>
                          <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "#374151" }}>{btn.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {(ungraded.length > 0 || pending.length > 0) && (
                    <div style={{ ...cardStyle, padding: "1.5rem", borderLeft: "4px solid #ef4444" }}>
                      <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><AlertCircle size={18} color="#ef4444" /> Needs Attention</h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                        {ungraded.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "#fef2f2", borderRadius: "10px" }}><span style={{ fontSize: "0.9rem", color: "#991b1b", fontWeight: 600 }}>{ungraded.length} submission{ungraded.length > 1 ? "s" : ""} need grading</span><button className="btn-primary btn-sm" onClick={() => setTab("assignments")}>Grade Now</button></div>}
                        {pending.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "#fffbeb", borderRadius: "10px" }}><span style={{ fontSize: "0.9rem", color: "#92400e", fontWeight: 600 }}>{pending.length} enrolment request{pending.length > 1 ? "s" : ""} pending</span><button className="btn-primary btn-sm" onClick={() => setTab("members")}>Review</button></div>}
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ ...cardStyle, padding: "1.5rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "1rem" }}><Activity size={18} color="#6b7280" /> Recent Submissions</h3>
                  {submissions.slice(0, 6).map((s, i) => (
                    <div key={i} style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", alignItems: "center" }}>
                      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.8rem", flexShrink: 0 }}>{(s.student_name || "S").charAt(0).toUpperCase()}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "0.85rem", color: "#111", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.student_name}</div>
                        <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>{formatDateTime(s.created_at)}</div>
                      </div>
                      {s.graded ? <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#10b981", background: "#d1fae5", padding: "0.15rem 0.5rem", borderRadius: "6px" }}>Graded</span> : <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#ef4444", background: "#fee2e2", padding: "0.15rem 0.5rem", borderRadius: "6px" }}>Pending</span>}
                    </div>
                  ))}
                  {submissions.length === 0 && <p style={{ fontSize: "0.85rem", color: "#6b7280", fontStyle: "italic" }}>No submissions yet.</p>}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ MEMBERS / STUDENTS ══════════════════════ */}
          {tab === "members" && (
            <div style={{ maxWidth: "900px" }} className="as-sec">
              <h2 style={sectionTitle}>Students</h2>
              <p style={sectionSub}>Manage enrolment requests and current students.</p>

              {pending.length > 0 && (
                <div style={{ ...cardStyle, padding: "1.5rem", marginBottom: "1.5rem", borderLeft: `4px solid ${theme}` }}>
                  <h3 style={{ fontWeight: 800, fontSize: "1rem", color: "#111", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><AlertCircle size={18} color={theme} /> Pending Requests ({pending.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {pending.map(m => (
                      <div key={m.id} className="mgmt-row" style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.85rem 1rem", background: "#f9fafb", borderRadius: "10px", border: "1px solid #f3f4f6" }}>
                        <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: `${theme}20`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0 }}>{(m.student_name || "S").charAt(0).toUpperCase()}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#111" }}>{m.student_name || "Unknown Student"}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{m.student_email}</div>
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#9ca3af" }}>{formatDate(m.created_at)}</div>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <button className="btn-primary btn-sm" onClick={() => setMemberStatus(m, "approved")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><UserCheck size={14} /> Approve</button>
                          <button className="btn-outline btn-sm" onClick={() => setMemberStatus(m, "rejected")} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", color: "#ef4444", borderColor: "#ef4444" }}><UserX size={14} /> Decline</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ ...cardStyle, padding: "1.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
                  <h3 style={{ fontWeight: 800, fontSize: "1rem", color: "#111" }}>Enrolled Students ({approved.length})</h3>
                  <input type="text" placeholder="Search students..." value={memberSearch} onChange={e => setMemberSearch(e.target.value)} style={{ ...inputStyle, width: "220px" }} className="manage-input" />
                </div>
                {approved.filter(m => !memberSearch || (m.student_name || "").toLowerCase().includes(memberSearch.toLowerCase()) || (m.student_email || "").toLowerCase().includes(memberSearch.toLowerCase())).length === 0 ? (
                  <div style={{ textAlign: "center", padding: "3rem", color: "#6b7280" }}>
                    <Users size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} />
                    <p style={{ fontWeight: 600 }}>No students enrolled yet.</p>
                  </div>
                ) : (
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead><tr style={{ borderBottom: "2px solid #f3f4f6" }}>
                      <th style={{ padding: "0.75rem 1rem", fontSize: "0.78rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Student</th>
                      <th style={{ padding: "0.75rem 1rem", fontSize: "0.78rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Joined</th>
                      <th style={{ padding: "0.75rem 1rem", fontSize: "0.78rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Submissions</th>
                      <th style={{ padding: "0.75rem 1rem", fontSize: "0.78rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Actions</th>
                    </tr></thead>
                    <tbody>
                      {approved.filter(m => !memberSearch || (m.student_name || "").toLowerCase().includes(memberSearch.toLowerCase()) || (m.student_email || "").toLowerCase().includes(memberSearch.toLowerCase())).map(m => (
                        <tr key={m.id} className="mgmt-row" style={{ borderBottom: "1px solid #f3f4f6" }}>
                          <td style={{ padding: "0.85rem 1rem" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                              <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.85rem", flexShrink: 0 }}>{(m.student_name || "S").charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "#111" }}>{m.student_name || "—"}</div>
                                <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{m.student_email}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "0.85rem 1rem", fontSize: "0.85rem", color: "#6b7280" }}>{formatDate(m.created_at)}</td>
                          <td style={{ padding: "0.85rem 1rem" }}>
                            <span style={{ fontWeight: 700, color: "#111", fontSize: "0.9rem" }}>{submissions.filter(s => s.student_id === m.student_id).length}</span>
                          </td>
                          <td style={{ padding: "0.85rem 1rem" }}>
                            <button onClick={() => removeMember(m)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.82rem", fontWeight: 600 }}><Trash2 size={14} /> Remove</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════ CONTENT ══════════════════════ */}
          {tab === "content" && (
            <div style={{ maxWidth: "900px" }} className="as-sec">
              <h2 style={sectionTitle}>Classes & Posts</h2>
              <p style={sectionSub}>Publish class materials, announcements, and resources for your students.</p>

              <div style={{ ...cardStyle, padding: "1.75rem", marginBottom: "2rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Plus size={18} color={theme} /> Create New Post</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label style={labelStyle}>Post Type</label>
                    <select value={postForm.type} onChange={e => setPostForm(f => ({ ...f, type: e.target.value }))} style={inputStyle} className="manage-input">
                      <option value="class">📚 Class / Lesson</option>
                      <option value="announcement">📢 Announcement</option>
                      <option value="material">📎 Resource / Material</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Title *</label>
                    <input type="text" value={postForm.title} onChange={e => setPostForm(f => ({ ...f, title: e.target.value }))} style={inputStyle} placeholder="e.g. Introduction to Algebra" className="manage-input" />
                  </div>
                </div>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={labelStyle}>Video URL (YouTube / Loom)</label>
                  <input type="url" value={postForm.video_url} onChange={e => setPostForm(f => ({ ...f, video_url: e.target.value }))} style={inputStyle} placeholder="https://youtube.com/watch?v=..." className="manage-input" />
                </div>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={labelStyle}>Lesson Content</label>
                  <RichTextEditor
                    value={postForm.content}
                    onChange={html => setPostForm(f => ({ ...f, content: html }))}
                    onImageUpload={async (file) => {
                      const url = await uploadMaterial(file);
                      return url;
                    }}
                    placeholder="Write lesson notes, paste content, or insert images..."
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", background: "#f8f9fc", border: "1px solid #e5e7eb", borderRadius: "8px", padding: "0.6rem 1rem", cursor: "pointer", fontWeight: 600, fontSize: "0.85rem", color: "#374151" }}>
                    <Upload size={16} color={theme} /> {uploadingFile ? "Uploading..." : postForm.file_name || "Attach File"}
                    <input type="file" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFileAttach(f); e.currentTarget.value = ""; }} />
                  </label>
                  {postForm.file_name && <span style={{ fontSize: "0.8rem", color: "#6b7280" }}>📎 {postForm.file_name}</span>}
                  <button className="btn-primary" onClick={addPost} disabled={busy || uploadingFile} style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Publish Post
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {posts.length === 0 && (
                  <div style={{ ...cardStyle, padding: "3rem", textAlign: "center", color: "#6b7280" }}>
                    <BookOpen size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} />
                    <p style={{ fontWeight: 600, color: "#374151" }}>No posts yet.</p>
                    <p style={{ fontSize: "0.85rem" }}>Publish your first class above.</p>
                  </div>
                )}
                {posts.map(p => (
                  <div key={p.id} style={{ ...cardStyle, padding: "1.25rem", display: "flex", gap: "1rem", alignItems: "flex-start" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: p.type === "class" ? `${theme}15` : p.type === "announcement" ? "#fef3c7" : "#f3e8ff", color: p.type === "class" ? theme : p.type === "announcement" ? "#d97706" : "#7c3aed", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {p.type === "class" ? <BookOpen size={20} /> : p.type === "announcement" ? <AlertCircle size={20} /> : <FileText size={20} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                        <h4 style={{ fontWeight: 800, color: "#111", fontSize: "0.95rem", margin: 0 }}>{p.title}</h4>
                        <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
                          <span style={{ fontSize: "0.72rem", fontWeight: 700, background: "#f3f4f6", color: "#6b7280", padding: "0.2rem 0.6rem", borderRadius: "6px", textTransform: "capitalize" }}>{p.type}</span>
                          <button onClick={() => deletePost(p.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}><Trash2 size={16} /></button>
                        </div>
                      </div>
                      {p.content && <div style={{ fontSize: "0.82rem", color: "#6b7280", marginTop: "0.3rem" }} dangerouslySetInnerHTML={{ __html: p.content.slice(0, 120) + (p.content.length > 120 ? "..." : "") }} />}
                      <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem", fontSize: "0.75rem", color: "#9ca3af" }}>
                        {p.video_url && <span style={{ color: "#8b5cf6", fontWeight: 600 }}>▶ Has video</span>}
                        {p.file_name && <span style={{ color: "#059669", fontWeight: 600 }}>📎 {p.file_name}</span>}
                        <span>{formatDate(p.created_at)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══════════════════════ ASSIGNMENTS ══════════════════════ */}
          {tab === "assignments" && (
            <div style={{ maxWidth: "1000px" }} className="as-sec">
              <h2 style={sectionTitle}>Assignments & Grading</h2>
              <p style={sectionSub}>Create assignments and grade student submissions.</p>

              <div style={{ ...cardStyle, padding: "1.75rem", marginBottom: "2rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Plus size={18} color={theme} /> New Task</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label style={labelStyle}>Type</label>
                    <select value={assignForm.type} onChange={e => setAssignForm(f => ({ ...f, type: e.target.value }))} style={inputStyle} className="manage-input">
                      <option value="assignment">Assignment</option>
                      <option value="quiz">Interactive Quiz</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Title *</label>
                    <input type="text" value={assignForm.title} onChange={e => setAssignForm(f => ({ ...f, title: e.target.value }))} style={inputStyle} placeholder="e.g. Chapter 5 Quiz" className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Points</label>
                    <input type="number" min={0} max={1000} value={assignForm.points} onChange={e => setAssignForm(f => ({ ...f, points: Number(e.target.value) }))} style={inputStyle} className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Due Date</label>
                    <input type="datetime-local" value={assignForm.due_date} onChange={e => setAssignForm(f => ({ ...f, due_date: e.target.value }))} style={inputStyle} className="manage-input" />
                  </div>
                </div>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={labelStyle}>Instructions</label>
                  <textarea value={assignForm.instructions} onChange={e => setAssignForm(f => ({ ...f, instructions: e.target.value }))} rows={2} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} placeholder="Describe what students need to do..." className="manage-input" />
                </div>
                
                {assignForm.type === "quiz" && (
                  <div style={{ background: "#f8f9fc", padding: "1.5rem", borderRadius: "12px", border: "1px solid #e5e7eb", marginBottom: "1.5rem" }}>
                    <h4 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem" }}>Quiz Questions</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                      {assignForm.questions.map((q, qi) => (
                        <div key={qi} style={{ background: "#fff", padding: "1rem", borderRadius: "8px", border: "1px solid #d1d5db" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                            <label style={{ ...labelStyle, marginBottom: 0 }}>Question {qi + 1}</label>
                            {assignForm.questions.length > 1 && <button onClick={() => setAssignForm(f => ({ ...f, questions: f.questions.filter((_, i) => i !== qi) }))} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "0.8rem", fontWeight: 700 }}>Remove</button>}
                          </div>
                          <input type="text" value={q.q} onChange={e => { const n = [...assignForm.questions]; n[qi].q = e.target.value; setAssignForm(f => ({...f, questions: n})); }} style={{ ...inputStyle, marginBottom: "0.75rem" }} placeholder="Enter question..." />
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                            {q.options.map((opt, oi) => (
                              <div key={oi} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <input type="radio" checked={q.answerIdx === oi} onChange={() => { const n = [...assignForm.questions]; n[qi].answerIdx = oi; setAssignForm(f => ({...f, questions: n})); }} />
                                <input type="text" value={opt} onChange={e => { const n = [...assignForm.questions]; n[qi].options[oi] = e.target.value; setAssignForm(f => ({...f, questions: n})); }} style={{ ...inputStyle, padding: "0.4rem 0.6rem" }} placeholder={`Option ${oi + 1}`} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => setAssignForm(f => ({ ...f, questions: [...f.questions, { q: "", options: ["", "", "", ""], answerIdx: 0 }] }))} className="btn-outline btn-sm" style={{ marginTop: "1rem", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                      <Plus size={14} /> Add Question
                    </button>
                  </div>
                )}

                <button className="btn-primary" onClick={addAssignment} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} {assignForm.type === "quiz" ? "Publish Quiz" : "Create Assignment"}
                </button>
              </div>

              {assignments.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {assignments.map(a => {
                    const subs = submissions.filter(s => s.assignment_id === a.id);
                    const gradedSubs = subs.filter(s => s.graded);
                    return (
                      <div key={a.id} style={{ ...cardStyle, overflow: "hidden" }}>
                        <div style={{ padding: "1.25rem 1.5rem", background: "#fafafa", borderBottom: "1px solid #f3f4f6", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                          <div>
                            <h4 style={{ fontWeight: 800, color: "#111", fontSize: "1rem", margin: 0 }}>{a.title}</h4>
                            <div style={{ display: "flex", gap: "1rem", marginTop: "0.3rem", fontSize: "0.78rem", color: "#6b7280" }}>
                              {a.due_date && <span>📅 Due: {formatDateTime(a.due_date)}</span>}
                              <span>🏆 {a.points} pts</span>
                              <span>📬 {subs.length} submitted · {gradedSubs.length} graded</span>
                            </div>
                          </div>
                          <button onClick={() => deleteAssignment(a.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}><Trash2 size={18} /></button>
                        </div>
                        {a.instructions && <div style={{ padding: "0.75rem 1.5rem", background: "#fffbeb", fontSize: "0.85rem", color: "#92400e", borderBottom: "1px solid #f3f4f6" }}>📝 {a.instructions}</div>}
                        {subs.length === 0 ? (
                          <div style={{ padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "0.85rem" }}>No submissions yet.</div>
                        ) : (
                          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                            <thead><tr style={{ background: "#f9fafb" }}>
                              <th style={{ padding: "0.7rem 1.5rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Student</th>
                              <th style={{ padding: "0.7rem 1.5rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Submitted</th>
                              <th style={{ padding: "0.7rem 1.5rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Score</th>
                              <th style={{ padding: "0.7rem 1.5rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Action</th>
                            </tr></thead>
                            <tbody>
                              {subs.map(s => (
                                <tr key={s.id} className="mgmt-row" style={{ borderTop: "1px solid #f3f4f6" }}>
                                  <td style={{ padding: "0.75rem 1.5rem", fontWeight: 600, fontSize: "0.9rem", color: "#111" }}>{s.student_name || "—"}</td>
                                  <td style={{ padding: "0.75rem 1.5rem", fontSize: "0.82rem", color: "#6b7280" }}>{formatDate(s.created_at)}</td>
                                  <td style={{ padding: "0.75rem 1.5rem" }}>
                                    {s.graded ? <span style={{ fontWeight: 800, color: s.score! >= 70 ? "#10b981" : "#ef4444" }}>{s.score}%</span> : <span style={{ fontSize: "0.8rem", color: "#f59e0b", fontWeight: 700 }}>Pending</span>}
                                  </td>
                                  <td style={{ padding: "0.75rem 1.5rem" }}>
                                    <button onClick={() => { setGradingId(s.id); setGradeScore(s.score || 0); setGradeFeedback(s.feedback || ""); }} className="btn-outline btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                                      <Edit3 size={14} /> {s.graded ? "Edit Grade" : "Grade"}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {assignments.length === 0 && (
                <div style={{ ...cardStyle, padding: "3rem", textAlign: "center", color: "#6b7280" }}>
                  <ClipboardList size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} />
                  <p style={{ fontWeight: 600, color: "#374151" }}>No assignments yet.</p>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════ SESSIONS ══════════════════════ */}
          {tab === "sessions" && (
            <div style={{ maxWidth: "800px" }} className="as-sec">
              <h2 style={sectionTitle}>Live Sessions</h2>
              <p style={sectionSub}>Schedule live classes and virtual meetings for your students.</p>

              <div style={{ ...cardStyle, padding: "1.75rem", marginBottom: "2rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Plus size={18} color={theme} /> Schedule New Session</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label style={labelStyle}>Session Title *</label>
                    <input type="text" value={eventForm.title} onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))} style={inputStyle} placeholder="e.g. Weekly Live Q&A" className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Date & Time</label>
                    <input type="datetime-local" value={eventForm.starts_at} onChange={e => setEventForm(f => ({ ...f, starts_at: e.target.value }))} style={inputStyle} className="manage-input" />
                  </div>
                </div>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={labelStyle}>Meeting Link (Google Meet, Zoom, etc.)</label>
                  <input type="url" value={eventForm.meeting_url} onChange={e => setEventForm(f => ({ ...f, meeting_url: e.target.value }))} style={inputStyle} placeholder="https://meet.google.com/..." className="manage-input" />
                </div>
                <div style={{ marginBottom: "1rem" }}>
                  <label style={labelStyle}>Description</label>
                  <textarea value={eventForm.description} onChange={e => setEventForm(f => ({ ...f, description: e.target.value }))} rows={2} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} placeholder="What will be covered in this session?" className="manage-input" />
                </div>
                <button className="btn-primary" onClick={addEvent} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />} Schedule Session
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {events.length === 0 && (
                  <div style={{ ...cardStyle, padding: "3rem", textAlign: "center", color: "#6b7280" }}>
                    <Video size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} />
                    <p style={{ fontWeight: 600, color: "#374151" }}>No sessions scheduled yet.</p>
                  </div>
                )}
                {events.map(e => {
                  const isPast = e.starts_at ? new Date(e.starts_at) < new Date() : false;
                  return (
                    <div key={e.id} style={{ ...cardStyle, padding: "1.25rem 1.5rem", display: "flex", gap: "1rem", alignItems: "flex-start" }}>
                      <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: isPast ? "#f3f4f6" : `${theme}15`, color: isPast ? "#9ca3af" : theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Video size={22} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <h4 style={{ fontWeight: 800, color: "#111", fontSize: "0.95rem", margin: 0 }}>{e.title}</h4>
                          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                            {isPast ? <span style={{ fontSize: "0.72rem", fontWeight: 700, background: "#f3f4f6", color: "#6b7280", padding: "0.2rem 0.6rem", borderRadius: "6px" }}>Past</span> : <span style={{ fontSize: "0.72rem", fontWeight: 700, background: `${theme}15`, color: theme, padding: "0.2rem 0.6rem", borderRadius: "6px" }}>Upcoming</span>}
                            <button onClick={() => deleteEvent(e.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}><Trash2 size={16} /></button>
                          </div>
                        </div>
                        {e.starts_at && <div style={{ fontSize: "0.82rem", color: "#6b7280", marginTop: "0.3rem" }}>📅 {formatDateTime(e.starts_at)}</div>}
                        {e.description && <div style={{ fontSize: "0.85rem", color: "#374151", marginTop: "0.5rem" }}>{e.description}</div>}
                        {e.meeting_url && (
                          <a href={e.meeting_url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", marginTop: "0.75rem", color: theme, fontWeight: 700, fontSize: "0.85rem", textDecoration: "none" }}>
                            <Link2 size={14} /> Join Session
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════ INBOX ══════════════════════ */}
          {tab === "inbox" && (
            <div style={{ maxWidth: "1000px" }} className="as-sec">
              <h2 style={sectionTitle}>Inbox</h2>
              <p style={sectionSub}>Direct messages with your students.</p>
              
              <div style={{ display: "flex", gap: "1.5rem", height: "600px" }}>
                {/* Students List */}
                <div style={{ ...cardStyle, width: "300px", display: "flex", flexDirection: "column", overflow: "hidden", flexShrink: 0 }}>
                  <div style={{ padding: "1rem", borderBottom: "1px solid #f3f4f6", background: "#f9fafb", fontWeight: 800, color: "#111" }}>
                    Conversations
                  </div>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    {approved.length === 0 ? <div style={{ padding: "1.5rem", color: "#9ca3af", fontSize: "0.85rem", textAlign: "center" }}>No approved students yet.</div> : approved.map(m => {
                      const latest = messages.filter(msg => msg.sender_id === m.student_id || msg.receiver_id === m.student_id).pop();
                      return (
                        <button key={m.student_id} onClick={() => setActiveStudentId(m.student_id)} style={{ width: "100%", textAlign: "left", padding: "1rem", background: activeStudentId === m.student_id ? `${theme}10` : "none", border: "none", borderBottom: "1px solid #f3f4f6", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.85rem", color: "#6b7280", flexShrink: 0 }}>{(m.student_name || "S").charAt(0).toUpperCase()}</div>
                          <div style={{ overflow: "hidden", flex: 1 }}>
                            <div style={{ fontWeight: 700, color: "#111", fontSize: "0.9rem", textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden" }}>{m.student_name || "Student"}</div>
                            <div style={{ fontSize: "0.75rem", color: "#6b7280", textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden" }}>{latest ? latest.content : "Start chatting"}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Messages View */}
                <div style={{ ...cardStyle, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                  {!activeStudentId ? (
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#9ca3af" }}>
                      <MessageSquare size={40} style={{ opacity: 0.3, marginBottom: "1rem" }} />
                      <p>Select a student to view messages</p>
                    </div>
                  ) : (() => {
                    const activeStudent = approved.find(m => m.student_id === activeStudentId);
                    const studentMessages = messages.filter(msg => msg.sender_id === activeStudentId || msg.receiver_id === activeStudentId);
                    return (
                      <>
                        <div style={{ padding: "1.25rem", borderBottom: "1px solid #f3f4f6", background: "#f9fafb", display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1rem", color: "#6b7280", flexShrink: 0 }}>{(activeStudent?.student_name || "S").charAt(0).toUpperCase()}</div>
                          <div>
                            <div style={{ fontWeight: 800, color: "#111" }}>{activeStudent?.student_name || "Student"}</div>
                            <div style={{ fontSize: "0.75rem", color: "#10b981", fontWeight: 600 }}>Approved Student</div>
                          </div>
                        </div>
                        <div style={{ flex: 1, overflowY: "auto", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                          {studentMessages.length === 0 ? <p style={{ textAlign: "center", color: "#9ca3af", margin: "auto" }}>No messages yet.</p> : studentMessages.map(m => {
                            const isMe = m.sender_name === "Instructor";
                            return (
                              <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: isMe ? "flex-end" : "flex-start" }}>
                                <div style={{ background: isMe ? theme : "#f3f4f6", color: isMe ? "#fff" : "#111", padding: "0.6rem 1rem", borderRadius: "14px", borderBottomRightRadius: isMe ? "2px" : "14px", borderBottomLeftRadius: !isMe ? "2px" : "14px", maxWidth: "80%" }}>
                                  <div style={{ fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>{m.content}</div>
                                </div>
                                <div style={{ fontSize: "0.65rem", color: "#9ca3af", marginTop: "0.2rem" }}>{formatDateTimeShort(m.created_at)}</div>
                              </div>
                            );
                          })}
                        </div>
                        <div style={{ padding: "1rem", borderTop: "1px solid #f3f4f6", background: "#fff", display: "flex", gap: "0.5rem" }}>
                          <input value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") sendDirectMessage(); }} placeholder="Type a message..." style={{ flex: 1, ...inputStyle }} />
                          <button className="btn-primary" onClick={sendDirectMessage} disabled={!newMessage.trim()} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Send size={15} /> Send</button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ TIMETABLE ══════════════════════ */}
          {tab === "timetable" && (
            <div style={{ maxWidth: "900px" }} className="as-sec">
              <h2 style={sectionTitle}>Timetable</h2>
              <p style={sectionSub}>Set up your weekly recurring class schedule.</p>

              <div style={{ ...cardStyle, padding: "1.75rem", marginBottom: "2rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Plus size={18} color={theme} /> Add Time Slot</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label style={labelStyle}>Day</label>
                    <select value={ttForm.day_of_week} onChange={e => setTtForm(f => ({ ...f, day_of_week: Number(e.target.value) }))} style={inputStyle} className="manage-input">
                      {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Start Time</label>
                    <input type="time" value={ttForm.start_time} onChange={e => setTtForm(f => ({ ...f, start_time: e.target.value }))} style={inputStyle} className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>End Time</label>
                    <input type="time" value={ttForm.end_time} onChange={e => setTtForm(f => ({ ...f, end_time: e.target.value }))} style={inputStyle} className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Subject *</label>
                    <input type="text" value={ttForm.subject} onChange={e => setTtForm(f => ({ ...f, subject: e.target.value }))} style={inputStyle} placeholder="e.g. Math" className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Room / Location</label>
                    <input type="text" value={ttForm.room} onChange={e => setTtForm(f => ({ ...f, room: e.target.value }))} style={inputStyle} placeholder="e.g. Room 3 / Online" className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Color</label>
                    <input type="color" value={ttForm.color} onChange={e => setTtForm(f => ({ ...f, color: e.target.value }))} style={{ ...inputStyle, height: "42px", padding: "0.25rem" }} className="manage-input" />
                  </div>
                </div>
                <button className="btn-primary" onClick={addTimetableSlot} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add Slot
                </button>
              </div>

              {/* Weekly Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "1rem" }}>
                {DAYS.map((day, dayIndex) => {
                  const daySlots = timetable.filter(t => t.day_of_week === dayIndex);
                  return (
                    <div key={dayIndex} style={{ ...cardStyle, overflow: "hidden" }}>
                      <div style={{ background: daySlots.length > 0 ? `${theme}10` : "#f9fafb", padding: "0.75rem 1rem", borderBottom: "1px solid #f3f4f6", fontWeight: 800, fontSize: "0.85rem", color: daySlots.length > 0 ? theme : "#9ca3af" }}>{day}</div>
                      <div style={{ padding: "0.75rem" }}>
                        {daySlots.length === 0 && <p style={{ fontSize: "0.78rem", color: "#d1d5db", fontStyle: "italic", textAlign: "center", padding: "0.75rem 0" }}>No classes</p>}
                        {daySlots.map(slot => (
                          <div key={slot.id} style={{ display: "flex", gap: "0.5rem", alignItems: "center", padding: "0.6rem 0.75rem", borderRadius: "8px", marginBottom: "0.5rem", background: `${slot.color || theme}18`, borderLeft: `3px solid ${slot.color || theme}` }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: "0.85rem", color: "#111" }}>{slot.subject}</div>
                              <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>{slot.start_time} – {slot.end_time}{slot.room ? ` · ${slot.room}` : ""}</div>
                            </div>
                            <button onClick={() => deleteTimetableSlot(slot.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", flexShrink: 0 }}><X size={14} /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════ ATTENDANCE ══════════════════════ */}
          {tab === "attendance" && (
            <div style={{ maxWidth: "900px" }} className="as-sec">
              <h2 style={sectionTitle}>Attendance</h2>
              <p style={sectionSub}>Mark and review student attendance per session.</p>

              <div style={{ ...cardStyle, padding: "1.75rem", marginBottom: "2rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem" }}>Take Attendance</h3>
                <div style={{ marginBottom: "1.25rem" }}>
                  <label style={labelStyle}>Select Session</label>
                  <select value={attendanceEventId} onChange={e => { setAttendanceEventId(e.target.value); setAttendanceMap({}); }} style={{ ...inputStyle, maxWidth: "400px" }} className="manage-input">
                    <option value="">— Choose a session —</option>
                    {events.map(e => <option key={e.id} value={e.id}>{e.title}{e.starts_at ? ` (${formatDate(e.starts_at)})` : ""}</option>)}
                  </select>
                </div>

                {attendanceEventId && approved.length === 0 && <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>No enrolled students.</p>}

                {attendanceEventId && approved.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginBottom: "1.5rem" }}>
                    {approved.map(m => {
                      const existing = attendance.find(a => a.event_id === attendanceEventId && a.student_id === m.student_id);
                      const current = attendanceMap[m.student_id] || existing?.status || "present";
                      return (
                        <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.85rem 1.25rem", background: "#f9fafb", borderRadius: "10px", border: "1px solid #f3f4f6" }}>
                          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0 }}>{(m.student_name || "S").charAt(0).toUpperCase()}</div>
                          <span style={{ flex: 1, fontWeight: 700, color: "#111", fontSize: "0.9rem" }}>{m.student_name || m.student_email}</span>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            {(["present", "late", "absent", "excused"] as const).map(status => (
                              <button key={status} onClick={() => setAttendanceMap(m2 => ({ ...m2, [m.student_id]: status }))} style={{ padding: "0.35rem 0.75rem", border: "1px solid", borderRadius: "6px", cursor: "pointer", fontSize: "0.78rem", fontWeight: 700, transition: "all 0.15s", background: current === status ? (status === "present" ? "#10b981" : status === "late" ? "#f59e0b" : status === "absent" ? "#ef4444" : "#3b82f6") : "transparent", color: current === status ? "#fff" : "#6b7280", borderColor: current === status ? "transparent" : "#d1d5db" }}>
                                {status.charAt(0).toUpperCase() + status.slice(1)}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {attendanceEventId && approved.length > 0 && (
                  <button className="btn-primary" onClick={submitAttendance} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save Attendance
                  </button>
                )}
              </div>

              {/* Attendance History */}
              <div style={{ ...cardStyle, padding: "1.5rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1.25rem" }}>Attendance History</h3>
                {attendance.length === 0 ? (
                  <p style={{ color: "#6b7280", textAlign: "center", padding: "2rem", fontSize: "0.9rem" }}>No attendance records yet.</p>
                ) : (
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead><tr style={{ background: "#f9fafb" }}>
                      <th style={{ padding: "0.7rem 1rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Student</th>
                      <th style={{ padding: "0.7rem 1rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Session</th>
                      <th style={{ padding: "0.7rem 1rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Status</th>
                      <th style={{ padding: "0.7rem 1rem", fontSize: "0.75rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase" }}>Date</th>
                    </tr></thead>
                    <tbody>
                      {attendance.slice().reverse().slice(0, 50).map(a => {
                        const evnt = events.find(e => e.id === a.event_id);
                        const member = members.find(m => m.student_id === a.student_id);
                        const statusColor: Record<string, string> = { present: "#10b981", late: "#f59e0b", absent: "#ef4444", excused: "#3b82f6" };
                        return (
                          <tr key={a.id} className="mgmt-row" style={{ borderTop: "1px solid #f3f4f6" }}>
                            <td style={{ padding: "0.75rem 1rem", fontSize: "0.88rem", fontWeight: 600, color: "#111" }}>{member?.student_name || a.student_id.slice(0, 8)}</td>
                            <td style={{ padding: "0.75rem 1rem", fontSize: "0.85rem", color: "#6b7280" }}>{evnt?.title || "—"}</td>
                            <td style={{ padding: "0.75rem 1rem" }}>
                              <span style={{ fontSize: "0.78rem", fontWeight: 800, color: statusColor[a.status] || "#6b7280", background: `${statusColor[a.status]}15`, padding: "0.2rem 0.65rem", borderRadius: "6px", textTransform: "capitalize" }}>{a.status}</span>
                            </td>
                            <td style={{ padding: "0.75rem 1rem", fontSize: "0.82rem", color: "#9ca3af" }}>{formatDate(a.marked_at)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════ ANALYTICS ══════════════════════ */}
          {tab === "analytics" && (
            <div style={{ maxWidth: "1000px" }} className="as-sec">
              <h2 style={sectionTitle}>Analytics</h2>
              <p style={sectionSub}>Monitor your school's performance and student engagement.</p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
                {[
                  { label: "Class Average", value: `${avgGrade}%`, color: "#10b981", bg: "#d1fae5" },
                  { label: "Total Submissions", value: submissions.length, color: theme, bg: `${theme}15` },
                  { label: "Active Students", value: approved.length, color: "#8b5cf6", bg: "#ede9fe" },
                  { label: "Ungraded", value: ungraded.length, color: "#ef4444", bg: "#fee2e2" },
                  { label: "Total Posts", value: posts.length, color: "#f59e0b", bg: "#fef3c7" },
                  { label: "Upcoming Sessions", value: events.filter(e => e.starts_at && new Date(e.starts_at) > new Date()).length, color: "#06b6d4", bg: "#cffafe" },
                ].map((m, i) => (
                  <div key={i} style={{ ...cardStyle, padding: "1.25rem" }}>
                    <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 600, marginBottom: "0.25rem" }}>{m.label}</div>
                    <div style={{ fontSize: "2rem", fontWeight: 900, color: m.color }}>{m.value}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem" }}>
                <div style={{ ...cardStyle, padding: "1.75rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.4rem" }}>Grade Distribution</h3>
                  <p style={{ fontSize: "0.8rem", color: "#6b7280", marginBottom: "1rem" }}>Based on {submissions.filter(s => s.graded).length} graded submissions</p>
                  <DonutChart data={[
                    { label: "A (90–100%)", value: submissions.filter(s => s.graded && (s.score || 0) >= 90).length, color: "#10b981" },
                    { label: "B (80–89%)", value: submissions.filter(s => s.graded && (s.score || 0) >= 80 && (s.score || 0) < 90).length, color: "#3b82f6" },
                    { label: "C (70–79%)", value: submissions.filter(s => s.graded && (s.score || 0) >= 70 && (s.score || 0) < 80).length, color: "#f59e0b" },
                    { label: "D/F (<70%)", value: submissions.filter(s => s.graded && (s.score || 0) < 70).length, color: "#ef4444" },
                  ]} />
                </div>

                <div style={{ ...cardStyle, padding: "1.75rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.4rem" }}>Content Breakdown</h3>
                  <p style={{ fontSize: "0.8rem", color: "#6b7280", marginBottom: "1rem" }}>Posts by type</p>
                  <DonutChart data={[
                    { label: "Classes", value: posts.filter(p => p.type === "class").length, color: theme },
                    { label: "Announcements", value: posts.filter(p => p.type === "announcement").length, color: "#f59e0b" },
                    { label: "Materials", value: posts.filter(p => p.type === "material").length, color: "#8b5cf6" },
                  ]} />
                </div>

                <div style={{ ...cardStyle, padding: "1.75rem", gridColumn: "1 / -1" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.4rem" }}>Submission Activity</h3>
                  <p style={{ fontSize: "0.8rem", color: "#6b7280", marginBottom: "0.5rem" }}>Submissions per assignment</p>
                  <BarChart
                    color={theme}
                    data={assignments.slice(0, 10).map(a => ({ label: a.title.slice(0, 12), value: submissions.filter(s => s.assignment_id === a.id).length }))}
                  />
                  {assignments.length === 0 && <p style={{ textAlign: "center", color: "#9ca3af", fontSize: "0.85rem" }}>No assignments yet.</p>}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ AI TOOLS ══════════════════════ */}
          {tab === "ai_tools" && (
            <div style={{ maxWidth: "800px" }} className="as-sec">
              <h2 style={sectionTitle}><Sparkles size={24} color={theme} style={{ verticalAlign: "middle", marginRight: "0.5rem" }} />AI Teacher Tools</h2>
              <p style={sectionSub}>Generate quizzes, lesson plans, and grading rubrics instantly.</p>

              <div style={{ ...cardStyle, padding: "2rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.25rem" }}>
                  <div>
                    <label style={labelStyle}>Generate Type</label>
                    <select value={aiType} onChange={e => setAiType(e.target.value)} style={inputStyle} className="manage-input">
                      <option value="quiz">📝 Quiz (Multiple Choice)</option>
                      <option value="lesson plan">📋 Lesson Plan</option>
                      <option value="grading rubric">🏅 Grading Rubric</option>
                    </select>
                  </div>
                </div>
                <label style={labelStyle}>Describe what you want to generate</label>
                <textarea className="manage-input" value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} placeholder={`e.g. A 5-question quiz about photosynthesis for grade 9...`} style={{ ...inputStyle, minHeight: "100px", resize: "vertical", fontFamily: "inherit", marginBottom: "1.25rem" }} />
                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                  <button className="btn-primary" disabled={aiGenerating} onClick={generateAiContent} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                    {aiGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Generate
                  </button>
                  {aiResponse && <button className="btn-outline" onClick={() => { navigator.clipboard.writeText(aiResponse); showToast("Copied!"); }} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}><Download size={16} /> Copy to Clipboard</button>}
                  {aiResponse && <button className="btn-outline" onClick={() => { setPostForm(f => ({ ...f, type: "class", title: `AI: ${aiType}`, content: `<pre style="white-space:pre-wrap">${aiResponse}</pre>` })); setTab("content"); showToast("Added to content editor!"); }} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}><BookOpen size={16} /> Post as Class</button>}
                </div>

                {aiResponse && (
                  <div style={{ marginTop: "2rem", background: "#f8f9fc", borderRadius: "12px", border: `1px solid ${theme}30`, overflow: "hidden" }}>
                    <div style={{ background: `${theme}10`, padding: "0.75rem 1rem", borderBottom: `1px solid ${theme}20`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.8rem", fontWeight: 700, color: theme, display: "flex", alignItems: "center", gap: "0.4rem" }}><Sparkles size={14} /> AI Generated Output</span>
                    </div>
                    <pre style={{ padding: "1.5rem", fontSize: "0.88rem", color: "#374151", whiteSpace: "pre-wrap", maxHeight: "450px", overflowY: "auto", margin: 0, fontFamily: "inherit", lineHeight: 1.7 }}>{aiResponse}</pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════ BRANDING ══════════════════════ */}
          {tab === "branding" && (
            <div style={{ maxWidth: "700px" }} className="as-sec">
              <h2 style={sectionTitle}>Customization</h2>
              <p style={sectionSub}>Edit your school's appearance and information.</p>

              <div style={{ ...cardStyle, padding: "2rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label style={labelStyle}>School Name</label>
                    <input type="text" value={brandingForm.name || ""} onChange={e => setBrandingForm(f => ({ ...f, name: e.target.value }))} style={inputStyle} className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Category</label>
                    <select value={brandingForm.category || ""} onChange={e => setBrandingForm(f => ({ ...f, category: e.target.value }))} style={inputStyle} className="manage-input">
                      <option value="">Select category</option>
                      {AFTERSCHOOL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>Tagline</label>
                    <input type="text" value={brandingForm.tagline || ""} onChange={e => setBrandingForm(f => ({ ...f, tagline: e.target.value }))} style={inputStyle} placeholder="e.g. Learn more, achieve more" className="manage-input" />
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>About / Description</label>
                    <textarea rows={4} value={brandingForm.about || ""} onChange={e => setBrandingForm(f => ({ ...f, about: e.target.value }))} style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }} placeholder="Describe your afterschool program..." className="manage-input" />
                  </div>
                  <div>
                    <label style={labelStyle}>Theme Color</label>
                    <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                      <input type="color" value={brandingForm.theme_color || "#4f46e5"} onChange={e => setBrandingForm(f => ({ ...f, theme_color: e.target.value }))} style={{ height: "42px", width: "60px", padding: "0.25rem", border: "1px solid #d1d5db", borderRadius: "8px", cursor: "pointer" }} />
                      <input type="text" value={brandingForm.theme_color || "#4f46e5"} onChange={e => setBrandingForm(f => ({ ...f, theme_color: e.target.value }))} style={{ ...inputStyle, flex: 1 }} className="manage-input" />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Logo URL</label>
                    <input type="url" value={brandingForm.logo_url || ""} onChange={e => setBrandingForm(f => ({ ...f, logo_url: e.target.value }))} style={inputStyle} placeholder="https://..." className="manage-input" />
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={labelStyle}>Banner Image URL</label>
                    <input type="url" value={brandingForm.banner_url || ""} onChange={e => setBrandingForm(f => ({ ...f, banner_url: e.target.value }))} style={inputStyle} placeholder="https://..." className="manage-input" />
                    {brandingForm.banner_url && <div style={{ marginTop: "0.5rem", height: "120px", borderRadius: "10px", background: `center/cover no-repeat url(${brandingForm.banner_url})`, border: "1px solid #e5e7eb" }} />}
                  </div>
                </div>

                <div style={{ marginTop: "1.5rem", padding: "1.25rem", background: `${brandingForm.theme_color || theme}10`, borderRadius: "12px", border: `1px solid ${brandingForm.theme_color || theme}30`, marginBottom: "1.5rem" }}>
                  <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#6b7280", marginBottom: "0.25rem", textTransform: "uppercase" }}>Preview</div>
                  <div style={{ fontWeight: 900, fontSize: "1.1rem", color: brandingForm.theme_color || theme }}>{brandingForm.name || "School Name"}</div>
                  <div style={{ fontSize: "0.85rem", color: "#6b7280" }}>{brandingForm.tagline || "Tagline will appear here"}</div>
                </div>

                <button className="btn-primary" onClick={saveBranding} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save Changes
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════════ SETTINGS ══════════════════════ */}
          {tab === "settings" && (
            <div style={{ maxWidth: "700px" }} className="as-sec">
              <h2 style={sectionTitle}>Settings</h2>
              <p style={sectionSub}>Manage your school configuration and preferences.</p>

              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                <div style={{ ...cardStyle, padding: "1.75rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem" }}>School Information</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {[
                      { label: "School ID", value: school.id },
                      { label: "Slug / URL", value: `/afterschool/${school.slug}` },
                      { label: "Status", value: school.status.charAt(0).toUpperCase() + school.status.slice(1) },
                      { label: "Created", value: formatDate(school.created_at) },
                    ].map((item, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "0.75rem 1rem", background: "#f9fafb", borderRadius: "8px" }}>
                        <span style={{ fontSize: "0.85rem", color: "#6b7280", fontWeight: 600 }}>{item.label}</span>
                        <span style={{ fontSize: "0.85rem", color: "#111", fontWeight: 700, fontFamily: "monospace" }}>{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ ...cardStyle, padding: "1.75rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.5rem" }}>Quick Links</h3>
                  <p style={{ fontSize: "0.85rem", color: "#6b7280", marginBottom: "1rem" }}>Useful links for your school.</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <Link href={`/afterschool/${school.slug}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: theme, fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}><Eye size={16} /> View Student Dashboard</Link>
                    <Link href="/afterschool" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", color: theme, fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}><ArrowLeft size={16} /> Back to Afterschool Directory</Link>
                  </div>
                </div>

                <div style={{ ...cardStyle, padding: "1.75rem", borderColor: "#fca5a5", borderWidth: "1px", borderStyle: "solid" }}>
                  <h3 style={{ fontWeight: 800, color: "#dc2626", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><AlertCircle size={18} /> Danger Zone</h3>
                  <p style={{ fontSize: "0.85rem", color: "#6b7280", marginBottom: "1.25rem" }}>Permanently delete this afterschool program and all its data. This action <strong>cannot be undone</strong>.</p>
                  <button onClick={deleteSchool} disabled={busy} style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: "8px", padding: "0.75rem 1.5rem", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }}>
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Delete This School
                  </button>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
