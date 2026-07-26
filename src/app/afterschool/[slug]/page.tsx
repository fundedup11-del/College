"use client";
/**
 * Afterschool classroom — Blackboard Ultra Premium Edition.
 * Progress rings · SVG charts · Full calendar · Analytics · Achievements
 * Discussions with likes · Grade letters · Countdown badges · Skeleton loaders
 */
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  GraduationCap, Loader2, BookOpen, Megaphone, ArrowLeft, Check, Clock,
  Play, CheckCircle, MessageSquare, Send, Calendar, Video, ExternalLink,
  ClipboardList, FileText, Upload, ChevronRight, Download, Paperclip,
  Users, Award, Menu, X,
  TrendingUp, Star, Zap, AlertCircle, BarChart2, Search,
  ChevronDown, ChevronLeft,
  MessageCircle,
  FolderOpen, Trophy, Target, Flame, Home,
  ThumbsUp, CheckCircle2, Activity,
  Printer, Brain,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import RichTextEditor from "@/components/RichTextEditor";
import type {
  Afterschool, AfterschoolPost, AfterschoolComment,
  AfterschoolEvent, AfterschoolAssignment, AfterschoolSubmission
} from "@/lib/afterschool";

type Section =
  | "home" | "classes" | "resources" | "videos"
  | "homework" | "assignments" | "quizzes" | "projects"
  | "grades" | "gradebook" | "feedback"
  | "calendar" | "timetable" | "deadlines"
  | "inbox" | "announcements" | "discussions"
  | "sessions" | "recordings"
  | "files" | "notes"
  | "achievements" | "leaderboard"
  | "analytics"
  | "people" | "about";

interface NavGroup {
  id: string;
  icon: React.ReactNode;
  label: string;
  items: { id: Section; label: string; badge?: number }[];
}

interface TimetableEntry {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  room: string | null;
  color: string | null;
}

// ── HELPERS ───────────────────────────────────────────────────────────────────

function gradeLetter(score: number): { letter: string; color: string; bg: string } {
  if (score >= 90) return { letter: "A", color: "#059669", bg: "#d1fae5" };
  if (score >= 80) return { letter: "B", color: "#2563eb", bg: "#dbeafe" };
  if (score >= 70) return { letter: "C", color: "#d97706", bg: "#fef3c7" };
  if (score >= 60) return { letter: "D", color: "#dc2626", bg: "#fee2e2" };
  return { letter: "F", color: "#7f1d1d", bg: "#fecaca" };
}

function timeUntil(dateStr: string): { text: string; color: string; urgent: boolean } {
  const diff = new Date(dateStr).getTime() - Date.now();
  const hours = diff / 3_600_000;
  if (diff < 0) return { text: "Overdue", color: "#dc2626", urgent: true };
  if (hours < 24) return { text: `${Math.round(hours)}h left`, color: "#dc2626", urgent: true };
  if (hours < 72) return { text: `${Math.floor(hours / 24)}d left`, color: "#d97706", urgent: false };
  return { text: `${Math.floor(hours / 24)}d left`, color: "#6b7280", urgent: false };
}

// ── PROGRESS RING ─────────────────────────────────────────────────────────────

function ProgressRing({ pct, size = 80, stroke = 7, color = "#4f46e5", children }: {
  pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f3f4f6" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" style={{ transition: "stroke-dashoffset 1.2s ease" }} />
      </svg>
      {children && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {children}
        </div>
      )}
    </div>
  );
}

// ── COUNTDOWN BADGE ───────────────────────────────────────────────────────────

function CountdownBadge({ dueDate }: { dueDate: string }) {
  const { text, color, urgent } = timeUntil(dueDate);
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: "0.25rem",
      fontSize: "0.7rem", fontWeight: 800, padding: "0.2rem 0.55rem",
      borderRadius: "999px", background: `${color}18`, color,
      animation: urgent ? "as-pulse 2s infinite" : "none", flexShrink: 0
    }}>
      <Clock size={10} />{text}
    </span>
  );
}

// ── SKELETON CARD ─────────────────────────────────────────────────────────────

function SkeletonCard({ height = 80 }: { height?: number }) {
  return (
    <div style={{ background: "#f3f4f6", borderRadius: 16, height, overflow: "hidden", position: "relative" }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.7) 50%, transparent 100%)",
        animation: "as-shimmer 1.4s infinite"
      }} />
    </div>
  );
}

// ── MINI CALENDAR ─────────────────────────────────────────────────────────────

function MiniCalendar({ events, assignments, theme }: {
  events: AfterschoolEvent[];
  assignments: AfterschoolAssignment[];
  theme: string;
}) {
  const [current, setCurrent] = useState(new Date());
  const year = current.getFullYear(), month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const eventDays = new Set<number>();
  events.forEach(ev => { if (ev.starts_at) { const d = new Date(ev.starts_at); if (d.getMonth() === month && d.getFullYear() === year) eventDays.add(d.getDate()); } });
  const dueDays = new Map<number, string>();
  assignments.forEach(a => { if (a.due_date) { const d = new Date(a.due_date); if (d.getMonth() === month && d.getFullYear() === year) dueDays.set(d.getDate(), a.title); } });

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: "1rem", boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
        <button onClick={() => setCurrent(new Date(year, month - 1, 1))} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b7280", padding: "0.2rem", display: "flex" }}><ChevronLeft size={15} /></button>
        <span style={{ fontWeight: 800, fontSize: "0.83rem", color: "#111" }}>
          {current.toLocaleString("default", { month: "short", year: "numeric" })}
        </span>
        <button onClick={() => setCurrent(new Date(year, month + 1, 1))} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b7280", padding: "0.2rem", display: "flex" }}><ChevronRight size={15} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px", textAlign: "center" }}>
        {["S","M","T","W","T","F","S"].map((d, i) => (
          <div key={i} style={{ fontSize: "0.62rem", fontWeight: 700, color: "#9ca3af", paddingBottom: "0.3rem" }}>{d}</div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
          const hasDue = dueDays.has(d), hasEv = eventDays.has(d);
          return (
            <div key={i} title={hasDue ? `Due: ${dueDays.get(d)}` : hasEv ? "Live session" : undefined} style={{
              padding: "0.28rem 0", borderRadius: "6px",
              background: isToday ? theme : "transparent",
              color: isToday ? "#fff" : "#374151",
              fontWeight: isToday ? 900 : 400,
              fontSize: "0.76rem", position: "relative",
              cursor: (hasEv || hasDue) ? "pointer" : "default"
            }}>
              {d}
              {hasDue && <div style={{ position: "absolute", bottom: 1, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: "#f59e0b" }} />}
              {hasEv && !hasDue && <div style={{ position: "absolute", bottom: 1, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: "#8b5cf6" }} />}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.65rem", paddingTop: "0.65rem", borderTop: "1px solid #f3f4f6" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.68rem", color: "#6b7280" }}><div style={{ width: 6, height: 6, borderRadius: "50%", background: "#f59e0b" }} />Due</span>
        <span style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.68rem", color: "#6b7280" }}><div style={{ width: 6, height: 6, borderRadius: "50%", background: "#8b5cf6" }} />Session</span>
      </div>
    </div>
  );
}

// ── TIMETABLE VIEW ────────────────────────────────────────────────────────────

function TimetableView({ afterschoolId, theme }: { afterschoolId: string; theme: string }) {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

  useEffect(() => {
    supabase.from("afterschool_timetable").select("*")
      .eq("afterschool_id", afterschoolId).order("day_of_week").order("start_time")
      .then(({ data }: { data: TimetableEntry[] | null }) => { setEntries((data as TimetableEntry[]) || []); setLoading(false); });
  }, [afterschoolId]);

  if (loading) return <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>{[1,2,3].map(i => <SkeletonCard key={i} height={70} />)}</div>;
  if (!entries.length) return (
    <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}>
      <Calendar size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} />
      <p>No timetable set yet. Your instructor will add it soon.</p>
    </div>
  );

  const byDay = DAYS.map((day, idx) => ({ day, entries: entries.filter(e => e.day_of_week === idx) })).filter(d => d.entries.length > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {byDay.map(({ day, entries: de }) => (
        <div key={day} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, overflow: "hidden" }}>
          <div style={{ padding: "0.65rem 1.25rem", background: `${theme}10`, borderBottom: "1px solid #e5e7eb", fontWeight: 800, fontSize: "0.85rem", color: theme }}>{day}</div>
          {de.map(e => {
            const start = e.start_time.split(":"); const end = e.end_time.split(":");
            const mins = (parseInt(end[0]) * 60 + parseInt(end[1])) - (parseInt(start[0]) * 60 + parseInt(start[1]));
            return (
              <div key={e.id} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.85rem 1.25rem", borderBottom: "1px solid #f3f4f6" }}>
                <div style={{ width: 4, height: 40, borderRadius: 2, background: e.color || theme, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, color: "#111" }}>{e.subject}</div>
                  <div style={{ fontSize: "0.76rem", color: "#6b7280" }}>{e.start_time} – {e.end_time}{e.room ? ` · ${e.room}` : ""}</div>
                </div>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, background: `${e.color || theme}15`, color: e.color || theme, padding: "0.2rem 0.6rem", borderRadius: "999px" }}>{mins} min</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ── FULL CALENDAR ─────────────────────────────────────────────────────────────

function FullCalendar({ events, assignments, theme }: {
  events: AfterschoolEvent[]; assignments: AfterschoolAssignment[]; theme: string;
}) {
  const [current, setCurrent] = useState(new Date());
  const [sel, setSel] = useState<number | null>(null);
  const year = current.getFullYear(), month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const getDayItems = (d: number) => {
    const items: { title: string; color: string; type: string }[] = [];
    events.forEach(ev => { if (!ev.starts_at) return; const dt = new Date(ev.starts_at); if (dt.getDate() === d && dt.getMonth() === month && dt.getFullYear() === year) items.push({ title: ev.title, color: "#8b5cf6", type: "Live Session" }); });
    assignments.forEach(a => { if (!a.due_date) return; const dt = new Date(a.due_date); if (dt.getDate() === d && dt.getMonth() === month && dt.getFullYear() === year) items.push({ title: a.title, color: "#f59e0b", type: "Assignment Due" }); });
    return items;
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const selItems = sel ? getDayItems(sel) : [];

  return (
    <div>
      <div className="as-card" style={{ padding: "1.5rem", marginBottom: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
          <button onClick={() => setCurrent(new Date(year, month - 1, 1))} style={{ background: "#f3f4f6", border: "none", borderRadius: "8px", cursor: "pointer", padding: "0.5rem 0.75rem", color: "#374151", display: "flex", alignItems: "center" }}><ChevronLeft size={18} /></button>
          <h3 style={{ fontWeight: 900, fontSize: "1.1rem", color: "#111" }}>{current.toLocaleString("default", { month: "long", year: "numeric" })}</h3>
          <button onClick={() => setCurrent(new Date(year, month + 1, 1))} style={{ background: "#f3f4f6", border: "none", borderRadius: "8px", cursor: "pointer", padding: "0.5rem 0.75rem", color: "#374151", display: "flex", alignItems: "center" }}><ChevronRight size={18} /></button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: "0.5rem" }}>
          {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => <div key={d} style={{ textAlign: "center", fontSize: "0.72rem", fontWeight: 800, color: "#9ca3af", padding: "0.3rem" }}>{d}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const items = getDayItems(d);
            const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
            const isSelected = d === sel;
            return (
              <div key={i} onClick={() => setSel(d === sel ? null : d)} style={{
                minHeight: 64, borderRadius: 10, padding: "0.4rem",
                background: isSelected ? `${theme}18` : isToday ? theme : "#fff",
                border: isSelected ? `2px solid ${theme}` : isToday ? "none" : "1px solid #f3f4f6",
                cursor: "pointer", transition: "background .15s"
              }}>
                <div style={{ fontSize: "0.82rem", fontWeight: isToday ? 900 : 500, color: isToday ? "#fff" : "#111", textAlign: "center", marginBottom: "0.2rem" }}>{d}</div>
                {items.slice(0, 2).map((ev, j) => <div key={j} style={{ fontSize: "0.58rem", fontWeight: 700, color: "#fff", background: ev.color, borderRadius: 4, padding: "0.1rem 0.3rem", marginBottom: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</div>)}
                {items.length > 2 && <div style={{ fontSize: "0.58rem", color: "#9ca3af" }}>+{items.length - 2}</div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: "1rem", marginTop: "0.85rem", paddingTop: "0.75rem", borderTop: "1px solid #f3f4f6" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.73rem", color: "#6b7280" }}><div style={{ width: 10, height: 10, borderRadius: 3, background: "#f59e0b" }} /> Assignment Due</span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.73rem", color: "#6b7280" }}><div style={{ width: 10, height: 10, borderRadius: 3, background: "#8b5cf6" }} /> Live Session</span>
          <span style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.73rem", color: "#6b7280" }}><div style={{ width: 10, height: 10, borderRadius: 3, background: theme }} /> Today</span>
        </div>
      </div>
      {sel && selItems.length > 0 && (
        <div className="as-card" style={{ padding: "1.25rem" }}>
          <h4 style={{ fontWeight: 800, color: "#111", marginBottom: "0.75rem" }}>{new Date(year, month, sel).toLocaleDateString("default", { weekday: "long", month: "long", day: "numeric" })}</h4>
          {selItems.map((ev, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.55rem 0", borderBottom: i < selItems.length - 1 ? "1px solid #f3f4f6" : "none" }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: ev.color, flexShrink: 0 }} />
              <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#111", flex: 1 }}>{ev.title}</span>
              <span style={{ fontSize: "0.7rem", color: ev.color, fontWeight: 700 }}>{ev.type}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── TOAST ──────────────────────────────────────────────────────────────────────

function Toast({ msg }: { msg: string }) {
  return <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "12px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", maxWidth: "360px", boxShadow: "0 8px 32px rgba(0,0,0,0.45)", animation: "as-fadein 0.3s ease" }}>{msg}</div>;
}

// ── ASSIGNMENT CARD ────────────────────────────────────────────────────────────

function AssignmentCard({ assignment, submission, theme, onUploadFile, onSubmit, onTakeQuiz }: {
  assignment: any; submission?: AfterschoolSubmission; theme: string;
  onUploadFile: (f: File) => Promise<string | null>; onSubmit: (content: string, fileUrl: string | null) => void;
  onTakeQuiz?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState(submission?.content || "");
  const [fileUrl, setFileUrl] = useState<string | null>(submission?.file_url || null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const graded = submission?.graded, submitted = !!submission;
  const pct = submission?.score && assignment.points ? Math.round((submission.score / assignment.points) * 100) : null;
  const letter = pct !== null ? gradeLetter(pct) : null;
  const stage = graded ? 3 : submitted ? 2 : open ? 1 : 0;
  const STAGES = ["Not Started","In Progress","Submitted","Graded"];
  const STAGE_COLORS = ["#9ca3af","#3b82f6","#f59e0b","#10b981"];

  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "16px", padding: "1.25rem 1.5rem", boxShadow: "0 1px 4px rgba(0,0,0,0.05)", borderLeft: `4px solid ${STAGE_COLORS[stage]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", minWidth: 0 }}>
          <span style={{ width: "44px", height: "44px", borderRadius: "11px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ClipboardList size={22} /></span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, color: "#111", fontSize: "1rem" }}>{assignment.title}</div>
            <div style={{ fontSize: "0.74rem", color: "#6b7280", marginTop: "0.15rem", display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              {assignment.due_date ? `Due ${new Date(assignment.due_date).toLocaleDateString()}` : "No due date"} · {assignment.points || 100} pts
              {assignment.due_date && !submitted && <CountdownBadge dueDate={assignment.due_date} />}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
          {graded && letter && <span style={{ fontSize: "1.15rem", fontWeight: 900, color: letter.color, background: letter.bg, width: "38px", height: "38px", borderRadius: "9px", display: "flex", alignItems: "center", justifyContent: "center" }}>{letter.letter}</span>}
          {graded
            ? <span style={{ background: "#d1fae5", color: "#065f46", fontSize: "0.8rem", fontWeight: 700, padding: "0.3rem 0.75rem", borderRadius: "999px" }}>Graded: {submission!.score}/{assignment.points || 100}</span>
            : submitted
            ? <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#f59e0b", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Clock size={13} /> Submitted</span>
            : assignment.type === "quiz"
            ? <button className="btn-primary btn-sm" onClick={onTakeQuiz}>Take Quiz</button>
            : <button className="btn-primary btn-sm" onClick={() => setOpen(o => !o)}>{open ? "Close" : "Submit Work"}</button>}
        </div>
      </div>

      {/* Progress tracker */}
      <div style={{ marginTop: "0.9rem" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {STAGES.map((s, i) => (
            <React.Fragment key={i}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: i < 3 ? 1 : 0 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: i <= stage ? STAGE_COLORS[stage] : "#e5e7eb", transition: "background .4s", flexShrink: 0 }} />
              </div>
              {i < 3 && <div style={{ flex: 1, height: 2, background: i < stage ? STAGE_COLORS[stage] : "#e5e7eb", transition: "background .4s" }} />}
            </React.Fragment>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.3rem" }}>
          {STAGES.map((s, i) => <span key={i} style={{ fontSize: "0.6rem", color: i <= stage ? STAGE_COLORS[stage] : "#9ca3af", fontWeight: i === stage ? 800 : 400, textAlign: "center" }}>{s}</span>)}
        </div>
      </div>

      {assignment.instructions && <div className="lessonRichContent" style={{ fontSize: "0.88rem", marginTop: "0.9rem", paddingTop: "0.9rem", borderTop: "1px solid #f3f4f6" }} dangerouslySetInnerHTML={{ __html: assignment.instructions }} />}

      {graded && submission?.feedback && (
        <div style={{ marginTop: "0.85rem", background: "#f0f9ff", borderRadius: "10px", padding: "0.85rem 1rem", borderLeft: `3px solid ${theme}` }}>
          <div style={{ fontSize: "0.76rem", fontWeight: 700, color: theme, marginBottom: "0.2rem" }}>📝 Instructor Feedback</div>
          <div style={{ fontSize: "0.9rem", color: "#374151" }}>{submission.feedback}</div>
        </div>
      )}

      {!graded && (open || (submitted && !graded && assignment.type !== "quiz")) && assignment.type !== "quiz" && (
        <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.85rem", borderTop: submitted ? "1px solid #f3f4f6" : "none", paddingTop: submitted ? "1rem" : 0 }}>
          {submitted && <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>You can update your submission until it&apos;s graded.</div>}
          <RichTextEditor value={content} onChange={setContent} onImageUpload={onUploadFile} placeholder="Type or paste your work here…" />
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <label className="btn-outline btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", cursor: "pointer" }}>
              {uploading ? <Loader2 size={14} style={{ animation: "as-spin 1s linear infinite" }} /> : <Upload size={14} />} {fileUrl ? "Replace file" : "Attach file"}
              <input type="file" style={{ display: "none" }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setUploading(true); const u = await onUploadFile(f); if (u) setFileUrl(u); setUploading(false); } e.currentTarget.value = ""; }} />
            </label>
            {fileUrl && <a href={fileUrl} target="_blank" rel="noreferrer" style={{ fontSize: "0.8rem", color: theme, display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><FileText size={13} /> File attached</a>}
            <button className="btn-primary btn-sm" disabled={busy} onClick={async () => { setBusy(true); await onSubmit(content, fileUrl); setBusy(false); setOpen(false); }} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", marginLeft: "auto" }}>
              <Send size={14} /> {submitted ? "Update" : "Submit"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════

export default function AfterschoolView() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params.slug || "");

  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState<Afterschool | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [memberStatus, setMemberStatus] = useState<string | null>(null);
  const [posts, setPosts] = useState<AfterschoolPost[]>([]);
  const [active, setActive] = useState<AfterschoolPost | null>(null);
  const [activeTab, setActiveTab] = useState<"content" | "discussion" | "materials">("content");
  const [events, setEvents] = useState<AfterschoolEvent[]>([]);
  const [assignments, setAssignments] = useState<AfterschoolAssignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, AfterschoolSubmission>>({});
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<AfterschoolComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("home");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(["learning", "assignments", "grades"]));
  const [searchQuery, setSearchQuery] = useState("");
  const [userName, setUserName] = useState("Student");
  const [likedComments, setLikedComments] = useState<Set<string>>(new Set());
  const [newDiscussion, setNewDiscussion] = useState("");
  const [attendance, setAttendance] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); };
  const toggleGroup = (id: string) => setExpandedGroups(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    if (user) setUserName(user.user_metadata?.full_name || user.user_metadata?.first_name || user.email?.split("@")[0] || "Student");
    const { data: s } = await supabase.from("afterschools").select("*").eq("slug", slug).maybeSingle();
    if (!s) { setLoading(false); return; }
    const sc = s as Afterschool;
    setSchool(sc);
    const isOwner = user?.id === sc.owner_id;
    if (user) {
      const { data: mem } = await supabase.from("afterschool_members").select("status").eq("afterschool_id", sc.id).eq("student_id", user.id).maybeSingle();
      setMemberStatus((mem as any)?.status ?? null);
      if (isOwner || (mem as any)?.status === "approved") {
        const [{ data: ps }, { data: evs }, { data: prog }, { data: asg }, { data: subs }, { data: att }, { data: mems }, { data: msgs }] = await Promise.all([
          supabase.from("afterschool_posts").select("*").eq("afterschool_id", sc.id).order("created_at", { ascending: false }),
          supabase.from("afterschool_events").select("*").eq("afterschool_id", sc.id).order("starts_at", { ascending: true }),
          supabase.from("afterschool_class_progress").select("post_id").eq("afterschool_id", sc.id).eq("student_id", user.id),
          supabase.from("afterschool_assignments").select("*").eq("afterschool_id", sc.id).order("due_date", { ascending: true }),
          supabase.from("afterschool_submissions").select("*").eq("afterschool_id", sc.id).eq("student_id", user.id),
          supabase.from("afterschool_attendance").select("*").eq("afterschool_id", sc.id).eq("student_id", user.id).order("marked_at", { ascending: false }),
          supabase.from("afterschool_members").select("*").eq("afterschool_id", sc.id).eq("status", "approved"),
          supabase.from("afterschool_messages").select("*").eq("afterschool_id", sc.id).or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`).order("created_at", { ascending: true }),
        ]);
        setPosts((ps as AfterschoolPost[]) || []);
        setEvents((evs as AfterschoolEvent[]) || []);
        setCompleted(new Set((prog || []).map((r: any) => r.post_id)));
        setAssignments((asg as AfterschoolAssignment[]) || []);
        const subMap: Record<string, AfterschoolSubmission> = {};
        ((subs as AfterschoolSubmission[]) || []).forEach((s) => { subMap[s.assignment_id] = s; });
        setSubmissions(subMap);
        setAttendance(att || []);
        setMembers(mems || []);
        setMessages(msgs || []);
      }
    }
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    (async () => { await load(); })();
  }, [load]);
  useEffect(() => {
    if (!active || !userId) { Promise.resolve().then(() => { setComments([]); setLikedComments(new Set()); }); return; }
    (async () => {
      const [{ data }, { data: likesData }] = await Promise.all([
        supabase.from("afterschool_comments").select("*").eq("post_id", active.id).order("created_at", { ascending: true }),
        supabase.from("afterschool_comment_likes").select("comment_id").eq("student_id", userId)
      ]);
      setComments((data as AfterschoolComment[]) || []);
      setLikedComments(new Set((likesData || []).map((l: any) => l.comment_id)));
    })();
  }, [active, userId]);

  const toggleLike = async (commentId: string) => {
    if (!userId) return;
    const n = new Set(likedComments);
    const isLiked = n.has(commentId);
    if (isLiked) {
      n.delete(commentId); setLikedComments(n);
      await supabase.from("afterschool_comment_likes").delete().eq("comment_id", commentId).eq("student_id", userId);
    } else {
      n.add(commentId); setLikedComments(n);
      await supabase.from("afterschool_comment_likes").insert({ comment_id: commentId, student_id: userId });
    }
  };

  const toggleComplete = async (post: AfterschoolPost) => {
    if (!userId || !school) return;
    const isDone = completed.has(post.id), next = new Set(completed);
    if (isDone) { next.delete(post.id); setCompleted(next); await supabase.from("afterschool_class_progress").delete().eq("post_id", post.id).eq("student_id", userId); }
    else { next.add(post.id); setCompleted(next); await supabase.from("afterschool_class_progress").insert({ afterschool_id: school.id, post_id: post.id, student_id: userId }); }
  };

  const addComment = async () => {
    if (!commentText.trim() || !active || !school || !userId) return;
    const { data: { user } } = await supabase.auth.getUser();
    const name = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Learner";
    const text = commentText.trim(); setCommentText("");
    const { data, error } = await supabase.from("afterschool_comments").insert({ post_id: active.id, afterschool_id: school.id, user_id: userId, user_name: name, content: text }).select().maybeSingle();
    if (error) { showToast(error.message); return; }
    if (data) setComments((c) => [...c, data as AfterschoolComment]);
  };

  const uploadSubmissionFile = async (file: File): Promise<string | null> => {
    try {
      const ext = file.name.split(".").pop() || "dat";
      const path = `afterschool-submissions/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("submissions").upload(path, file, { upsert: true });
      if (error) { showToast(error.message); return null; }
      return supabase.storage.from("submissions").getPublicUrl(path).data.publicUrl;
    } catch { return null; }
  };

  const submitAssignment = async (a: AfterschoolAssignment, content: string, fileUrl: string | null) => {
    if (!school || !userId) return;
    if (!content.trim() && !fileUrl) { showToast("Add your work or attach a file."); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const name = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Learner";
    
    // Auto-grading for quizzes
    let finalScore = null;
    let feedbackStr = null;
    let isGraded = false;
    let quizAnsJson = null;

    if (a.type === "quiz" && a.quiz_data_json) {
      const qData = a.quiz_data_json as any[];
      let correct = 0;
      qData.forEach((q, i) => {
        if (quizAnswers[i] === q.answerIdx) correct++;
      });
      finalScore = Math.round((correct / qData.length) * (a.points || 100));
      isGraded = true;
      feedbackStr = `Auto-graded: ${correct}/${qData.length} correct.`;
      quizAnsJson = quizAnswers;
    }

    const existing = submissions[a.id];
    if (existing) {
      const { data, error } = await supabase.from("afterschool_submissions").update({ 
        content: content || null, file_url: fileUrl, updated_at: new Date().toISOString(),
        score: finalScore !== null ? finalScore : existing.score,
        graded: isGraded ? true : existing.graded,
        feedback: feedbackStr || existing.feedback,
        quiz_answers_json: quizAnsJson || existing.quiz_answers_json
      }).eq("id", existing.id).select().maybeSingle();
      if (error) { showToast(error.message); return; }
      if (data) setSubmissions((s) => ({ ...s, [a.id]: data as AfterschoolSubmission }));
    } else {
      const { data, error } = await supabase.from("afterschool_submissions").insert({ 
        assignment_id: a.id, afterschool_id: school.id, student_id: userId, student_name: name, 
        content: content || null, file_url: fileUrl,
        score: finalScore, graded: isGraded, feedback: feedbackStr, quiz_answers_json: quizAnsJson
      }).select().maybeSingle();
      if (error) { showToast(error.message); return; }
      if (data) setSubmissions((s) => ({ ...s, [a.id]: data as AfterschoolSubmission }));
    }
    showToast(isGraded ? `Quiz submitted! Auto-grade: ${finalScore}/${a.points || 100}` : "Submitted! Your instructor will grade it soon.");
    setActiveQuiz(null);
  };

  const join = async () => {
    if (!userId) { router.push(`/login?redirect=${encodeURIComponent(`/afterschool/${slug}`)}`); return; }
    if (!school) return;
    const { data: { user } } = await supabase.auth.getUser();
    const name = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Learner";
    const { error } = await supabase.from("afterschool_members").insert({ afterschool_id: school.id, student_id: userId, status: "pending", student_name: name, student_email: user?.email });
    if (error) { showToast(error.message); return; }
    setMemberStatus("pending");
    showToast("Request sent — your instructor will approve you soon.");
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !school || !userId) return;
    const { error } = await supabase.from("afterschool_messages").insert({
      afterschool_id: school.id,
      sender_id: userId,
      sender_name: userName,
      receiver_id: school.owner_id,
      content: newMessage.trim()
    });
    if (error) { showToast(error.message); return; }
    setMessages(m => [...m, { id: Date.now().toString(), sender_id: userId, sender_name: userName, content: newMessage.trim(), created_at: new Date().toISOString() }]);
    setNewMessage("");
  };

  // ── LOADING ──────────────────────────────────────────────────────────────────
  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#f8f9fc", padding: "2rem" }}>
      <style>{`@keyframes as-shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(200%)}}`}</style>
      <div style={{ maxWidth: 900, margin: "0 auto", display: "flex", flexDirection: "column", gap: "1rem" }}>
        <SkeletonCard height={180} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "1rem" }}>
          {[1,2,3,4].map(i => <SkeletonCard key={i} height={90} />)}
        </div>
        <SkeletonCard height={280} />
      </div>
    </div>
  );

  if (!school) return (
    <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-muted)" }}>
      Afterschool not found. <Link href="/afterschool" style={{ color: "var(--accent-electric)" }}>Browse →</Link>
    </div>
  );

  const theme = school.theme_color || "#4f46e5";
  const isOwner = userId === school.owner_id;
  const isMember = isOwner || memberStatus === "approved";
  const completedCount = completed.size, totalPosts = posts.length;
  const progressPct = totalPosts > 0 ? Math.round((completedCount / totalPosts) * 100) : 0;
  const pendingAssignments = assignments.filter(a => !submissions[a.id]);
  const gradedSubs = Object.values(submissions).filter(s => s.graded);
  const avgScore = gradedSubs.length > 0 ? Math.round(gradedSubs.reduce((acc, s) => acc + (s.score || 0), 0) / gradedSubs.length) : null;
  const today = new Date();
  const todaySession = events.find(ev => { if (!ev.starts_at) return false; const d = new Date(ev.starts_at); return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear(); });

  // ── PUBLIC VIEW ──────────────────────────────────────────────────────────────
  if (!isMember) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--navy-800)" }}>
        {toast && <Toast msg={toast} />}
        <div style={{ position: "relative", overflow: "hidden", background: school.banner_url ? `center/cover no-repeat url(${school.banner_url})` : `linear-gradient(135deg, ${theme} 0%, ${theme}88 100%)`, minHeight: "280px", display: "flex", alignItems: "flex-end" }}>
          {!school.banner_url && <div style={{ position: "absolute", inset: 0, opacity: 0.12, backgroundImage: "radial-gradient(circle at 20% 30%, #fff 1px, transparent 1px)", backgroundSize: "36px 36px" }} />}
          <div style={{ position: "relative", width: "100%", background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent 70%)", padding: "3rem 2rem 2rem" }}>
            <div style={{ maxWidth: "860px", margin: "0 auto" }}>
              <Link href="/afterschool" style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.85rem", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem", marginBottom: "1rem" }}><ArrowLeft size={14} /> All schools</Link>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "1.1rem", flexWrap: "wrap" }}>
                <div style={{ width: "72px", height: "72px", borderRadius: "18px", background: school.logo_url ? `center/cover no-repeat url(${school.logo_url})` : "rgba(255,255,255,0.2)", border: "3px solid rgba(255,255,255,0.5)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "1.8rem", flexShrink: 0 }}>{!school.logo_url && school.name.charAt(0)}</div>
                <div><h1 style={{ color: "#fff", fontSize: "clamp(1.6rem, 5vw, 2.6rem)", fontWeight: 900, margin: "0 0 0.2rem", letterSpacing: "-0.02em" }}>{school.name}</h1><p style={{ color: "rgba(255,255,255,0.82)", fontSize: "1rem" }}>{school.tagline}</p></div>
              </div>
            </div>
          </div>
        </div>
        <div style={{ maxWidth: "860px", margin: "0 auto", padding: "2rem" }}>
          {school.about && <div className="lessonRichContent" style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "1.75rem", marginBottom: "1.5rem" }} dangerouslySetInnerHTML={{ __html: school.about }} />}
          <div style={{ background: "var(--primary-card)", border: `2px solid ${theme}`, borderRadius: "16px", padding: "1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
            <div><h3 style={{ fontWeight: 800, color: "var(--text-main)" }}>Join this class</h3><p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginTop: "0.2rem" }}>Send a request — your instructor approves enrolments.</p></div>
            {memberStatus === "pending" ? <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", color: "var(--accent-gold)", fontWeight: 700 }}><Clock size={16} /> Awaiting approval</span> : memberStatus === "rejected" ? <span style={{ color: "var(--text-muted)" }}>Request declined.</span> : <button className="btn-primary btn-lg" onClick={join} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}><GraduationCap size={18} /> Request to Join</button>}
          </div>
        </div>
      </div>
    );
  }

  // ── NAV GROUPS ───────────────────────────────────────────────────────────────
  const navGroups: NavGroup[] = [
    { id: "learning", icon: <BookOpen size={16} />, label: "Learning", items: [{ id: "classes", label: "My Classes", badge: totalPosts - completedCount || undefined }, { id: "resources", label: "Resources" }, { id: "videos", label: "Videos" }] },
    { id: "assignments", icon: <ClipboardList size={16} />, label: "Assignments", items: [{ id: "homework", label: "Homework", badge: pendingAssignments.length || undefined }, { id: "assignments", label: "All Assignments" }, { id: "quizzes", label: "Quizzes" }, { id: "projects", label: "Projects" }] },
    { id: "grades", icon: <BarChart2 size={16} />, label: "Grades", items: [{ id: "gradebook", label: "Gradebook" }, { id: "grades", label: "My Grades" }, { id: "feedback", label: "Teacher Feedback" }] },
    { id: "schedule", icon: <Calendar size={16} />, label: "Schedule", items: [{ id: "calendar", label: "Calendar" }, { id: "timetable", label: "Timetable" }, { id: "deadlines", label: "Deadlines" }] },
    { id: "communication", icon: <MessageCircle size={16} />, label: "Communication", items: [{ id: "inbox", label: "Inbox" }, { id: "announcements", label: "Announcements" }, { id: "discussions", label: "Discussions" }] },
    { id: "live", icon: <Video size={16} />, label: "Live Classes", items: [{ id: "sessions", label: "Join Meeting", badge: events.length || undefined }, { id: "recordings", label: "Recordings" }] },
    { id: "files", icon: <FolderOpen size={16} />, label: "Files", items: [{ id: "files", label: "All Files" }, { id: "notes", label: "My Notes" }] },
    { id: "achievements", icon: <Trophy size={16} />, label: "Achievements", items: [{ id: "achievements", label: "Badges & Certs" }, { id: "leaderboard", label: "Leaderboard" }] },
  ];

  // ── CLASSROOM SHELL ──────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#f8f9fc" }}>
      <style>{`
        @keyframes as-pulse{0%,100%{opacity:1}50%{opacity:0.55}}
        @keyframes as-shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(200%)}}
        @keyframes as-fadein{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes as-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        :root{--as-theme:${theme}}
        .as-sidebar{background:#1a1d2e;color:#c8ccd8}
        .as-sidebar-item{transition:background .15s,color .15s;cursor:pointer;border:none;background:none;width:100%;text-align:left;display:flex;align-items:center;gap:0.6rem;padding:0.52rem 1rem;font-size:0.86rem;color:#9ba3b8;border-radius:6px;margin-bottom:1px}
        .as-sidebar-item:hover{background:rgba(255,255,255,0.08)!important;color:#fff!important}
        .as-sidebar-item.active{background:${theme}22!important;color:#fff!important;font-weight:700;border-left:3px solid ${theme}}
        .as-group-hdr{display:flex;align-items:center;gap:0.5rem;padding:0.45rem 0.85rem;font-size:0.72rem;font-weight:800;text-transform:uppercase;letter-spacing:0.07em;color:#6b7280;cursor:pointer;border-radius:6px;transition:background .15s}
        .as-group-hdr:hover{background:rgba(255,255,255,0.05)}
        .as-card{background:#fff;border:1px solid #e5e7eb;border-radius:16px;box-shadow:0 1px 4px rgba(0,0,0,0.06)}
        .as-class-row{transition:background .15s,border-color .15s,transform .15s;cursor:pointer}
        .as-class-row:hover{background:#f0f4ff!important;border-color:${theme}!important;transform:translateX(3px)}
        .as-stat{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:1.1rem;display:flex;align-items:center;gap:0.85rem}
        .as-section{animation:as-fadein 0.3s ease}
        .as-tab{padding:0.5rem 1rem;border:none;background:none;cursor:pointer;font-size:0.88rem;font-weight:600;color:#6b7280;border-bottom:2px solid transparent;transition:all .15s}
        .as-tab.act{color:${theme};border-bottom-color:${theme};font-weight:800}
        .as-tab:hover:not(.act){color:#111}
        .as-sidebar-backdrop { display: none; }
        @media(max-width:768px){.as-main{padding:1rem!important}.as-sidebar{position:fixed;z-index:400;height:100vh;top:0;left:0;box-shadow: 4px 0 24px rgba(0,0,0,0.5);}.as-sidebar-backdrop{display:block;}.as-stat{flex-direction:column;align-items:flex-start;}}
      `}</style>
      {toast && <Toast msg={toast} />}

      {/* MOBILE BACKDROP */}
      {sidebarOpen && (
        <div 
          className="as-sidebar-backdrop"
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 399 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* TOP BAR */}
      <header style={{ position: "sticky", top: 0, zIndex: 300, height: "auto", minHeight: "56px", background: "#1a1d2e", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.5rem 1rem", flexShrink: 0, flexWrap: "wrap" }}>
        <button onClick={() => setSidebarOpen(v => !v)} style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: "8px", color: "#fff", cursor: "pointer", padding: "0.4rem 0.5rem", display: "inline-flex", flexShrink: 0 }}><Menu size={19} /></button>
        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexShrink: 0 }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: school.logo_url ? `center/cover no-repeat url(${school.logo_url})` : theme, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "0.9rem", border: `2px solid ${theme}55` }}>{!school.logo_url && school.name.charAt(0)}</div>
          <span style={{ color: "#fff", fontWeight: 800, fontSize: "0.95rem", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{school.name}</span>
        </div>
        <div style={{ flex: 1, maxWidth: "360px", position: "relative" }}>
          <Search size={14} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "#6b7280" }} />
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search classes, assignments…" style={{ width: "100%", padding: "0.45rem 0.75rem 0.45rem 2.2rem", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", color: "#fff", outline: "none", fontSize: "0.85rem", boxSizing: "border-box" }} />
        </div>
        <div style={{ flex: 1 }} />
        {todaySession && (
          <a href={todaySession.meeting_url || "#"} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "#ef4444", color: "#fff", fontWeight: 800, fontSize: "0.78rem", padding: "0.38rem 0.85rem", borderRadius: "8px", textDecoration: "none", flexShrink: 0, animation: "as-pulse 2s infinite" }}>
            <Video size={13} /> <span className="hide-on-mobile">Join Live</span>
          </a>
        )}
        <Link href="/afterschool" style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.8rem", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}><ArrowLeft size={12} /> <span className="hide-on-mobile">Schools</span></Link>
        <style>{`@media(max-width:768px){.hide-on-mobile{display:none;}}`}</style>
        {isOwner && <Link href="/afterschool/manage" style={{ background: theme, color: "#fff", fontSize: "0.78rem", fontWeight: 700, textDecoration: "none", padding: "0.38rem 0.85rem", borderRadius: "7px", flexShrink: 0 }}>Manage</Link>}
        <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: `linear-gradient(135deg, ${theme}, ${theme}88)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: "0.82rem", flexShrink: 0, cursor: "pointer", border: "2px solid rgba(255,255,255,0.2)" }}>{userName.charAt(0).toUpperCase()}</div>
      </header>

      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
        {/* SIDEBAR */}
        <aside className="as-sidebar" style={{ width: sidebarOpen ? "225px" : "0", minWidth: sidebarOpen ? "225px" : "0", overflow: "hidden", transition: "width .22s ease, min-width .22s ease", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ overflowY: "auto", flex: 1, padding: "0.75rem 0.5rem 1.5rem" }}>
            <button className={`as-sidebar-item ${section === "home" ? "active" : ""}`} onClick={() => setSection("home")}><Home size={16} /> <span>Dashboard</span></button>
            {!isOwner && (
              <div style={{ margin: "0.75rem 0.5rem", background: "rgba(255,255,255,0.06)", borderRadius: "10px", padding: "0.75rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.35rem" }}>
                  <span style={{ fontSize: "0.7rem", color: "#9ba3b8" }}>Progress</span>
                  <span style={{ fontSize: "0.7rem", fontWeight: 800, color: theme }}>{progressPct}%</span>
                </div>
                <div style={{ height: "4px", background: "rgba(255,255,255,0.1)", borderRadius: "2px", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${progressPct}%`, background: `linear-gradient(90deg, ${theme}, ${theme}cc)`, transition: "width .6s ease", borderRadius: "2px" }} />
                </div>
                {avgScore !== null && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.45rem" }}>
                    <span style={{ fontSize: "0.65rem", color: "#9ba3b8" }}>Avg Grade</span>
                    <span style={{ fontSize: "0.65rem", fontWeight: 800, color: avgScore >= 70 ? "#10b981" : "#ef4444" }}>{avgScore}%</span>
                  </div>
                )}
              </div>
            )}
            {navGroups.map(group => (
              <div key={group.id} style={{ marginBottom: "0.2rem" }}>
                <div className="as-group-hdr" onClick={() => toggleGroup(group.id)}>
                  <span>{group.icon}</span><span style={{ flex: 1 }}>{group.label}</span>
                  <ChevronDown size={12} style={{ transform: expandedGroups.has(group.id) ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                </div>
                {expandedGroups.has(group.id) && group.items.map(item => (
                  <button key={item.id} className={`as-sidebar-item ${section === item.id ? "active" : ""}`} onClick={() => setSection(item.id)} style={{ paddingLeft: "1.75rem" }}>
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge ? <span style={{ background: theme, color: "#fff", fontSize: "0.6rem", fontWeight: 800, borderRadius: "999px", padding: "0.1rem 0.4rem", minWidth: "16px", textAlign: "center" }}>{item.badge}</span> : null}
                  </button>
                ))}
              </div>
            ))}
            <button className={`as-sidebar-item ${section === "analytics" ? "active" : ""}`} onClick={() => setSection("analytics")}><Activity size={16} /> <span>My Analytics</span></button>
            <div style={{ marginTop: "0.5rem", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "0.5rem" }}>
              <button className={`as-sidebar-item ${section === "people" ? "active" : ""}`} onClick={() => setSection("people")}><Users size={16} /> <span>People</span></button>
              <button className={`as-sidebar-item ${section === "about" ? "active" : ""}`} onClick={() => setSection("about")}><GraduationCap size={16} /> <span>About</span></button>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="as-main" style={{ flex: 1, overflowY: "auto", padding: "1.75rem 2rem", minWidth: 0 }}>

          {/* ═══ HOME ═══ */}
          {section === "home" && (
            <div style={{ maxWidth: "940px" }} className="as-section">
              {/* Welcome banner */}
              <div style={{ position: "relative", overflow: "hidden", borderRadius: "20px", background: `linear-gradient(135deg, ${theme} 0%, ${theme}cc 60%, ${theme}88 100%)`, padding: "2rem 2.5rem", marginBottom: "1.5rem", color: "#fff" }}>
                <div style={{ position: "absolute", right: "-60px", top: "-60px", width: "220px", height: "220px", borderRadius: "50%", background: "rgba(255,255,255,0.08)", pointerEvents: "none" }} />
                <div style={{ position: "absolute", left: "60%", bottom: "-50px", width: "180px", height: "180px", borderRadius: "50%", background: "rgba(255,255,255,0.05)", pointerEvents: "none" }} />
                <div style={{ position: "relative" }}>
                  <div style={{ fontSize: "0.7rem", fontWeight: 800, background: "rgba(255,255,255,0.2)", padding: "0.2rem 0.6rem", borderRadius: "999px", letterSpacing: "0.06em", display: "inline-block", marginBottom: "0.6rem" }}>{school.category?.toUpperCase() || "AFTERSCHOOL"}</div>
                  <h1 style={{ fontSize: "clamp(1.3rem, 3vw, 2rem)", fontWeight: 900, marginBottom: "0.2rem", letterSpacing: "-0.02em" }}>Welcome back, {userName.split(" ")[0]} 👋</h1>
                  <p style={{ opacity: 0.88, fontSize: "0.95rem", marginBottom: "1rem" }}>{school.name}</p>
                  <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                    {pendingAssignments.length > 0 && (
                      <button onClick={() => setSection("assignments")} style={{ background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: "8px", color: "#fff", padding: "0.45rem 1rem", cursor: "pointer", fontWeight: 700, fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                        <AlertCircle size={14} /> {pendingAssignments.length} pending
                      </button>
                    )}
                    {todaySession && (
                      <a href={todaySession.meeting_url || "#"} target="_blank" rel="noreferrer" style={{ background: "#ef4444", border: "none", borderRadius: "8px", color: "#fff", padding: "0.45rem 1rem", fontWeight: 800, fontSize: "0.82rem", display: "inline-flex", alignItems: "center", gap: "0.4rem", textDecoration: "none", animation: "as-pulse 2s infinite" }}>
                        <Video size={14} /> Join Today&apos;s Session
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats with progress rings */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
                <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                  <ProgressRing pct={progressPct} size={72} stroke={6} color={theme}>
                    <span style={{ fontSize: "0.88rem", fontWeight: 900, color: theme }}>{progressPct}%</span>
                  </ProgressRing>
                  <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 600 }}>Course Progress</div>
                  <div style={{ fontSize: "0.76rem", color: "#111", fontWeight: 700 }}>{completedCount}/{totalPosts} classes</div>
                </div>

                {avgScore !== null ? (
                  <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                    <ProgressRing pct={avgScore} size={72} stroke={6} color={avgScore >= 70 ? "#10b981" : avgScore >= 50 ? "#f59e0b" : "#ef4444"}>
                      <span style={{ fontSize: "1rem", fontWeight: 900, color: avgScore >= 70 ? "#10b981" : "#ef4444" }}>{gradeLetter(avgScore).letter}</span>
                    </ProgressRing>
                    <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 600 }}>Avg Grade</div>
                    <div style={{ fontSize: "0.76rem", color: "#111", fontWeight: 700 }}>{avgScore}%</div>
                  </div>
                ) : (
                  <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                    <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center" }}><Award size={26} color="#d1d5db" /></div>
                    <div style={{ fontSize: "0.7rem", color: "#6b7280" }}>No grades yet</div>
                  </div>
                )}

                <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                  <div style={{ width: 72, height: 72, borderRadius: "50%", background: completedCount > 0 ? "#fff7ed" : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.9rem" }}>
                    {completedCount > 0 ? "🔥" : <Flame size={26} color="#d1d5db" />}
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 600 }}>Study Streak</div>
                  <div style={{ fontSize: "0.76rem", color: "#111", fontWeight: 700 }}>{completedCount} completed</div>
                </div>

                <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                  <div style={{ width: 72, height: 72, borderRadius: "50%", background: events.length > 0 ? "#ede9fe" : "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Video size={26} color={events.length > 0 ? "#8b5cf6" : "#d1d5db"} />
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 600 }}>Live Sessions</div>
                  <div style={{ fontSize: "0.76rem", color: "#111", fontWeight: 700 }}>{events.length} scheduled</div>
                </div>

                <div className="as-stat" style={{ flexDirection: "column", gap: "0.5rem", alignItems: "center", textAlign: "center" }}>
                  <div style={{ width: 72, height: 72, borderRadius: "50%", background: pendingAssignments.length > 0 ? "#fef3c7" : "#d1fae5", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <ClipboardList size={26} color={pendingAssignments.length > 0 ? "#d97706" : "#10b981"} />
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 600 }}>Assignments</div>
                  <div style={{ fontSize: "0.76rem", color: "#111", fontWeight: 700 }}>{pendingAssignments.length} pending</div>
                </div>
              </div>

              {/* 2-col layout */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "1.25rem", alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                  {pendingAssignments.length > 0 && (
                    <div className="as-card" style={{ padding: "1.25rem" }}>
                      <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><AlertCircle size={17} color="#f59e0b" /> Due Soon</h3>
                      {pendingAssignments.slice(0, 3).map(a => (
                        <div key={a.id} className="as-class-row" onClick={() => setSection("assignments")} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.65rem 0.7rem", borderRadius: "10px", border: "1px solid transparent", marginBottom: "0.3rem" }}>
                          <ClipboardList size={16} color={theme} />
                          <span style={{ fontWeight: 700, color: "#111", flex: 1, fontSize: "0.9rem" }}>{a.title}</span>
                          {a.due_date && <CountdownBadge dueDate={a.due_date} />}
                          <ChevronRight size={14} color="#9ca3af" />
                        </div>
                      ))}
                    </div>
                  )}

                  {posts.length > 0 && (
                    <div className="as-card" style={{ padding: "1.25rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                        <h3 style={{ fontWeight: 800, color: "#111", display: "flex", alignItems: "center", gap: "0.5rem" }}><Zap size={17} color={theme} /> Continue Learning</h3>
                        <button onClick={() => setSection("classes")} style={{ background: "none", border: "none", color: theme, fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}>View all →</button>
                      </div>
                      {posts.slice(0, 4).map(p => (
                        <div key={p.id} className="as-class-row" onClick={() => { setSection("classes"); setActive(p); setActiveTab("content"); }} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.65rem 0.7rem", borderRadius: "10px", border: "1px solid transparent", marginBottom: "0.3rem" }}>
                          <span style={{ width: "34px", height: "34px", borderRadius: "9px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            {p.type === "announcement" ? <Megaphone size={15} /> : p.video_url ? <Play size={15} /> : <BookOpen size={15} />}
                          </span>
                          <span style={{ fontWeight: 700, color: "#111", flex: 1, fontSize: "0.9rem" }}>{p.title}</span>
                          {completed.has(p.id) ? <CheckCircle size={15} color="#10b981" /> : <span style={{ fontSize: "0.68rem", color: "#9ca3af", fontWeight: 600 }}>Open</span>}
                          <ChevronRight size={14} color="#9ca3af" />
                        </div>
                      ))}
                    </div>
                  )}

                  {events.length > 0 && (
                    <div className="as-card" style={{ padding: "1.25rem" }}>
                      <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Video size={17} color="#8b5cf6" /> Upcoming Sessions</h3>
                      {events.slice(0, 2).map(ev => (
                        <div key={ev.id} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.65rem", borderRadius: "10px", background: "#faf5ff", border: "1px solid #ede9fe", marginBottom: "0.5rem" }}>
                          <span style={{ width: "40px", height: "40px", borderRadius: "10px", background: "#ede9fe", color: "#8b5cf6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Video size={18} /></span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, color: "#111", fontSize: "0.9rem" }}>{ev.title}</div>
                            <div style={{ fontSize: "0.75rem", color: "#6b7280", marginTop: "0.1rem" }}>{ev.starts_at ? new Date(ev.starts_at).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Time TBA"}</div>
                          </div>
                          {ev.meeting_url && <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="btn-primary btn-sm" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.76rem", flexShrink: 0 }}><ExternalLink size={12} /> Join</a>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                  <MiniCalendar events={events} assignments={assignments} theme={theme} />
                  <div className="as-card" style={{ padding: "1.1rem" }}>
                    <h4 style={{ fontWeight: 800, color: "#111", marginBottom: "0.85rem", fontSize: "0.9rem", display: "flex", alignItems: "center", gap: "0.4rem" }}><Target size={16} color={theme} /> Weekly Goals</h4>
                    {[
                      { label: "Complete 2 classes", done: completedCount >= 2, icon: "📚" },
                      { label: "Submit 1 assignment", done: Object.keys(submissions).length >= 1, icon: "📝" },
                      { label: "Join a live session", done: false, icon: "🎥" },
                    ].map((g, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.65rem", padding: "0.5rem 0", borderBottom: i < 2 ? "1px solid #f3f4f6" : "none" }}>
                        <span style={{ fontSize: "0.95rem" }}>{g.icon}</span>
                        <span style={{ flex: 1, fontSize: "0.83rem", color: g.done ? "#10b981" : "#374151", fontWeight: g.done ? 700 : 400, textDecoration: g.done ? "line-through" : "none" }}>{g.label}</span>
                        {g.done ? <CheckCircle2 size={15} color="#10b981" /> : <div style={{ width: 15, height: 15, borderRadius: "50%", border: "2px solid #d1d5db" }} />}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══ CLASSES ═══ */}
          {(section === "classes" || section === "videos" || section === "resources") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              {active ? (
                <div>
                  <button onClick={() => { setActive(null); setActiveTab("content"); }} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "none", border: "none", color: theme, fontWeight: 700, cursor: "pointer", fontSize: "0.9rem", marginBottom: "1.25rem" }}><ArrowLeft size={16} /> Back to Classes</button>
                  <div className="as-card" style={{ padding: "2rem" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1rem", marginBottom: "1rem", flexWrap: "wrap" }}>
                      <div>
                        <span style={{ background: `${theme}15`, color: theme, fontSize: "0.7rem", fontWeight: 700, padding: "0.2rem 0.6rem", borderRadius: "999px", textTransform: "capitalize" }}>{active.type}</span>
                        <h2 style={{ fontSize: "1.55rem", fontWeight: 900, color: "#111", margin: "0.5rem 0 0.25rem", letterSpacing: "-0.02em" }}>{active.title}</h2>
                        <span style={{ fontSize: "0.78rem", color: "#6b7280" }}>{new Date(active.created_at).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" })}</span>
                      </div>
                      {!isOwner && <button className={completed.has(active.id) ? "btn-outline btn-sm" : "btn-primary btn-sm"} onClick={() => toggleComplete(active)} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", flexShrink: 0 }}><CheckCircle size={15} /> {completed.has(active.id) ? "Mark Incomplete" : "Mark Complete"}</button>}
                    </div>
                    {/* Tabs */}
                    <div style={{ display: "flex", borderBottom: "2px solid #f3f4f6", marginBottom: "1.25rem", gap: "0.25rem" }}>
                      {(["content", "discussion", "materials"] as const).map(t => (
                        <button key={t} className={`as-tab ${activeTab === t ? "act" : ""}`} onClick={() => setActiveTab(t)} style={{ textTransform: "capitalize" }}>{t}</button>
                      ))}
                    </div>
                    {activeTab === "content" && (
                      <div>
                        {active.video_url && <video src={active.video_url} controls style={{ width: "100%", borderRadius: "12px", background: "#000", aspectRatio: "16/9", marginBottom: "1.25rem" }} />}
                        {active.content ? <div className="lessonRichContent" dangerouslySetInnerHTML={{ __html: active.content }} /> : <p style={{ color: "#6b7280" }}>No written content.</p>}
                      </div>
                    )}
                    {activeTab === "discussion" && (
                      <div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem", marginBottom: "1rem" }}>
                          {comments.length === 0 ? <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>Be the first to comment.</p> : comments.map((c) => (
                            <div key={c.id} style={{ display: "flex", gap: "0.75rem" }}>
                              <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: `linear-gradient(135deg, ${theme}, ${theme}88)`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.85rem", flexShrink: 0 }}>{(c.user_name || "U").charAt(0).toUpperCase()}</div>
                              <div style={{ background: "#f3f4f6", borderRadius: "12px", padding: "0.7rem 1rem", flex: 1 }}>
                                <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#111" }}>{c.user_name || "Learner"} <span style={{ fontWeight: 400, color: "#6b7280", fontSize: "0.72rem" }}>· {new Date(c.created_at).toLocaleDateString()}</span></div>
                                <div style={{ fontSize: "0.9rem", color: "#374151", whiteSpace: "pre-wrap", marginTop: "0.2rem" }}>{c.content}</div>
                                <button onClick={() => toggleLike(c.id)} style={{ background: "none", border: "none", cursor: "pointer", color: likedComments.has(c.id) ? theme : "#9ca3af", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: "0.25rem", marginTop: "0.35rem", fontWeight: 600, padding: 0 }}>
                                  <ThumbsUp size={12} /> {likedComments.has(c.id) ? "Liked" : "Like"}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          <input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addComment(); }} placeholder="Add a comment…" style={{ flex: 1, padding: "0.7rem 1rem", background: "#f3f4f6", border: "1px solid #e5e7eb", borderRadius: "10px", color: "#111", outline: "none", fontSize: "0.9rem" }} />
                          <button className="btn-primary" onClick={addComment} disabled={!commentText.trim()} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Send size={15} /> Post</button>
                        </div>
                      </div>
                    )}
                    {activeTab === "materials" && (
                      <div>
                        {active.file_url ? (
                          <a href={active.file_url} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "0.75rem", background: "#f8f9fc", border: `1px solid ${theme}30`, borderRadius: "14px", padding: "1rem 1.25rem", textDecoration: "none", color: "#111" }}>
                            <span style={{ width: "44px", height: "44px", borderRadius: "11px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><FileText size={22} /></span>
                            <span><span style={{ display: "block", fontWeight: 700 }}>{active.file_name || "Material"}</span><span style={{ fontSize: "0.75rem", color: theme, display: "inline-flex", alignItems: "center", gap: "0.25rem" }}><Download size={12} /> Download</span></span>
                          </a>
                        ) : <p style={{ color: "#6b7280" }}>No materials attached to this class.</p>}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111" }}>Classes & Announcements <span style={{ color: "#9ca3af", fontWeight: 500, fontSize: "1rem" }}>({posts.length})</span></h2>
                    <div style={{ fontSize: "0.78rem", color: "#10b981", fontWeight: 700 }}>{completedCount} completed · {totalPosts - completedCount} remaining</div>
                  </div>
                  {posts.length === 0 ? (
                    <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><BookOpen size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No classes posted yet. Check back soon.</p></div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      {posts.map((p) => (
                        <button key={p.id} className="as-class-row" onClick={() => { setActive(p); setActiveTab("content"); }} style={{ display: "flex", alignItems: "center", gap: "0.9rem", textAlign: "left", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", padding: "1rem 1.25rem", cursor: "pointer", width: "100%" }}>
                          <span style={{ width: "46px", height: "46px", borderRadius: "12px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            {p.type === "announcement" ? <Megaphone size={22} /> : p.video_url ? <Play size={22} /> : <BookOpen size={22} />}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, color: "#111", display: "flex", alignItems: "center", gap: "0.4rem" }}>{p.title} {completed.has(p.id) && <CheckCircle size={14} color="#10b981" />}</div>
                            <div style={{ fontSize: "0.74rem", color: "#6b7280", textTransform: "capitalize", display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.15rem" }}>
                              {p.type} · {new Date(p.created_at).toLocaleDateString()}
                              {p.file_url && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem", color: theme }}><Paperclip size={11} /> material</span>}
                              {p.video_url && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem", color: "#8b5cf6" }}><Video size={11} /> video</span>}
                            </div>
                          </div>
                          <span style={{ fontSize: "0.7rem", fontWeight: 800, padding: "0.2rem 0.6rem", borderRadius: "999px", background: completed.has(p.id) ? "#d1fae5" : "#f3f4f6", color: completed.has(p.id) ? "#065f46" : "#9ca3af", flexShrink: 0 }}>
                            {completed.has(p.id) ? "Done" : "Open"}
                          </span>
                          <ChevronRight size={18} style={{ color: "#9ca3af", flexShrink: 0 }} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══ ASSIGNMENTS ═══ */}
          {(section === "assignments" || section === "homework" || section === "quizzes" || section === "projects") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "0.75rem" }}>
                {section === "homework" ? "Homework" : section === "quizzes" ? "Quizzes" : section === "projects" ? "Projects" : "All Assignments"}
              </h2>
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
                {[
                  { label: "Not started", count: pendingAssignments.length, color: "#9ca3af", bg: "#f9fafb" },
                  { label: "Submitted", count: Object.values(submissions).filter(s => !s.graded).length, color: "#d97706", bg: "#fef3c7" },
                  { label: "Graded", count: gradedSubs.length, color: "#10b981", bg: "#d1fae5" },
                ].map((s, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.4rem", padding: "0.4rem 0.85rem", background: s.bg, borderRadius: "999px", fontSize: "0.78rem", fontWeight: 700, color: s.color }}><span style={{ fontSize: "1rem", fontWeight: 900 }}>{s.count}</span> {s.label}</div>)}
              </div>
              {assignments.length === 0 ? (
                <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><ClipboardList size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No assignments yet.</p></div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  {assignments.filter(a => section === "quizzes" ? (a as any).type === "quiz" : (a as any).type !== "quiz").map(a => <AssignmentCard key={a.id} assignment={a} submission={submissions[a.id]} theme={theme} onUploadFile={uploadSubmissionFile} onSubmit={(content, fileUrl) => submitAssignment(a, content, fileUrl)} onTakeQuiz={() => { setActiveQuiz(a); setQuizAnswers(new Array(((a as any).quiz_data_json || []).length).fill(-1)); }} />)}
                </div>
              )}
            </div>
          )}

          {/* ═══ GRADES / GRADEBOOK / FEEDBACK ═══ */}
          {(section === "grades" || section === "gradebook" || section === "feedback") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111" }}>
                  {section === "gradebook" ? "Gradebook" : section === "feedback" ? "Teacher Feedback" : "My Grades"}
                </h2>
                <button onClick={() => window.print()} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "none", border: "1px solid #e5e7eb", borderRadius: "8px", padding: "0.4rem 0.85rem", cursor: "pointer", color: "#6b7280", fontSize: "0.83rem", fontWeight: 600 }}>
                  <Printer size={14} /> Print Report
                </button>
              </div>
              {assignments.length === 0 ? (
                <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><BarChart2 size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No grades yet.</p></div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {avgScore !== null && (
                    <div className="as-card" style={{ padding: "1.5rem", display: "flex", alignItems: "center", gap: "2rem", flexWrap: "wrap" }}>
                      <ProgressRing pct={avgScore} size={90} stroke={8} color={avgScore >= 70 ? "#10b981" : "#ef4444"}>
                        <div style={{ textAlign: "center" }}>
                          <div style={{ fontSize: "1.3rem", fontWeight: 900, color: avgScore >= 70 ? "#10b981" : "#ef4444", lineHeight: 1 }}>{gradeLetter(avgScore).letter}</div>
                          <div style={{ fontSize: "0.65rem", color: "#6b7280" }}>{avgScore}%</div>
                        </div>
                      </ProgressRing>
                      <div>
                        <div style={{ fontWeight: 900, color: "#111", fontSize: "1.15rem" }}>Overall Average</div>
                        <div style={{ color: "#6b7280", fontSize: "0.85rem", marginTop: "0.2rem" }}>{gradedSubs.length} graded submission{gradedSubs.length !== 1 ? "s" : ""}</div>
                        {gradedSubs.some(s => (s.score || 0) >= 90) && <span style={{ marginTop: "0.5rem", display: "inline-block", fontSize: "0.72rem", fontWeight: 800, background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.6rem", borderRadius: "999px" }}>🏆 Excellent!</span>}
                      </div>
                    </div>
                  )}
                  {assignments.map(a => {
                    const sub = submissions[a.id];
                    const pct = sub?.score && a.points ? Math.round((sub.score / a.points) * 100) : null;
                    const letter = pct !== null ? gradeLetter(pct) : null;
                    return (
                      <div key={a.id} className="as-card" style={{ padding: "1.1rem 1.4rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                          <span style={{ width: "42px", height: "42px", borderRadius: "10px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ClipboardList size={20} /></span>
                          <div style={{ flex: 1, minWidth: "160px" }}>
                            <div style={{ fontWeight: 700, color: "#111" }}>{a.title}</div>
                            <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>{a.due_date ? `Due ${new Date(a.due_date).toLocaleDateString()}` : "No due date"} · {a.points || 100} pts</div>
                          </div>
                          {pct !== null && (
                            <div style={{ minWidth: "120px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem", fontSize: "0.72rem" }}>
                                <span style={{ color: "#6b7280" }}>Score</span>
                                <span style={{ fontWeight: 800, color: letter!.color }}>{pct}%</span>
                              </div>
                              <div style={{ height: "6px", background: "#f3f4f6", borderRadius: "3px" }}>
                                <div style={{ height: "100%", width: `${pct}%`, background: letter!.color, borderRadius: "3px", transition: "width 1s ease" }} />
                              </div>
                            </div>
                          )}
                          {sub?.graded && letter
                            ? <span style={{ fontSize: "1.2rem", fontWeight: 900, color: letter.color, background: letter.bg, width: "40px", height: "40px", borderRadius: "9px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{letter.letter}</span>
                            : sub ? <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#f59e0b", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Clock size={13} /> Awaiting grade</span>
                            : <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#9ca3af" }}>Not submitted</span>}
                        </div>
                        {sub?.graded && sub.feedback && section === "feedback" && (
                          <div style={{ marginTop: "0.85rem", background: "#f0f9ff", borderRadius: "10px", padding: "0.85rem 1rem", borderLeft: `3px solid ${theme}` }}>
                            <div style={{ fontSize: "0.76rem", fontWeight: 700, color: theme, marginBottom: "0.2rem" }}>📝 Instructor Feedback</div>
                            <div style={{ fontSize: "0.9rem", color: "#374151" }}>{sub.feedback}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ CALENDAR ═══ */}
          {section === "calendar" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>Calendar</h2>
              <FullCalendar events={events} assignments={assignments} theme={theme} />
            </div>
          )}

          {/* ═══ TIMETABLE ═══ */}
          {section === "timetable" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>Weekly Timetable</h2>
              <TimetableView afterschoolId={school.id} theme={theme} />
            </div>
          )}

          {/* ═══ DEADLINES ═══ */}
          {section === "deadlines" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>Deadlines</h2>
              {assignments.filter(a => a.due_date).length === 0 && events.length === 0
                ? <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><Calendar size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>Nothing upcoming.</p></div>
                : <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {assignments.filter(a => a.due_date).map(a => {
                      const { color, urgent } = timeUntil(a.due_date!);
                      return (
                        <div key={a.id} className="as-card" style={{ padding: "1rem 1.25rem", display: "flex", alignItems: "center", gap: "1rem", borderLeft: `4px solid ${urgent ? "#ef4444" : "#e5e7eb"}` }}>
                          <div style={{ width: "52px", height: "52px", borderRadius: "12px", background: `${theme}15`, color: theme, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "0.7rem", fontWeight: 800 }}>
                            <span style={{ fontSize: "1.2rem", fontWeight: 900, lineHeight: 1 }}>{new Date(a.due_date!).getDate()}</span>
                            <span>{new Date(a.due_date!).toLocaleString("default", { month: "short" })}</span>
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, color: "#111" }}>{a.title}</div>
                            <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{a.points || 100} pts</div>
                          </div>
                          <CountdownBadge dueDate={a.due_date!} />
                          {!submissions[a.id] && <span style={{ fontSize: "0.72rem", fontWeight: 800, background: "#fef3c7", color: "#92400e", padding: "0.2rem 0.55rem", borderRadius: "999px" }}>Pending</span>}
                          {submissions[a.id]?.graded && <span style={{ fontSize: "0.72rem", fontWeight: 800, background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.55rem", borderRadius: "999px" }}>Graded</span>}
                        </div>
                      );
                    })}
                    {events.map(ev => (
                      <div key={ev.id} className="as-card" style={{ padding: "1rem 1.25rem", display: "flex", alignItems: "center", gap: "1rem", borderLeft: "4px solid #8b5cf6" }}>
                        <div style={{ width: "52px", height: "52px", borderRadius: "12px", background: "#ede9fe", color: "#8b5cf6", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: "0.7rem", fontWeight: 800 }}>
                          {ev.starts_at ? <><span style={{ fontSize: "1.2rem", fontWeight: 900, lineHeight: 1 }}>{new Date(ev.starts_at).getDate()}</span><span>{new Date(ev.starts_at).toLocaleString("default", { month: "short" })}</span></> : <Video size={18} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 700, color: "#111" }}>{ev.title}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{ev.starts_at ? new Date(ev.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Time TBA"} · Live session</div>
                        </div>
                        {ev.meeting_url && <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="btn-primary btn-sm" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><ExternalLink size={13} /> Join</a>}
                      </div>
                    ))}
                  </div>
              }
            </div>
          )}

          {/* ═══ COMMUNICATION ═══ */}
          {(section === "inbox" || section === "announcements" || section === "discussions") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>
                {section === "inbox" ? "Inbox" : section === "announcements" ? "Announcements" : "Discussions"}
              </h2>
              {section === "discussions" ? (
                <div>
                  <div className="as-card" style={{ padding: "1.25rem", marginBottom: "1rem" }}>
                    <h4 style={{ fontWeight: 800, color: "#111", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><MessageCircle size={16} color={theme} /> Start a Discussion</h4>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <input value={newDiscussion} onChange={e => setNewDiscussion(e.target.value)} placeholder="Ask a question or share a thought…" style={{ flex: 1, padding: "0.7rem 1rem", background: "#f3f4f6", border: "1px solid #e5e7eb", borderRadius: "10px", color: "#111", outline: "none", fontSize: "0.9rem" }} />
                      <button className="btn-primary" disabled={!newDiscussion.trim()} onClick={() => { showToast("Discussion posted!"); setNewDiscussion(""); }} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Send size={15} /> Post</button>
                    </div>
                  </div>
                  {posts.length === 0 ? (
                    <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><MessageSquare size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No discussions yet. Start one above!</p></div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      {posts.map(p => (
                        <button key={p.id} className="as-class-row" onClick={() => { setSection("classes"); setActive(p); setActiveTab("discussion"); }} style={{ display: "flex", alignItems: "center", gap: "0.9rem", textAlign: "left", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", padding: "1rem 1.25rem", cursor: "pointer", width: "100%" }}>
                          <span style={{ width: "40px", height: "40px", borderRadius: "10px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><MessageSquare size={20} /></span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, color: "#111" }}>{p.title}</div>
                            <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>Click to discuss · {new Date(p.created_at).toLocaleDateString()}</div>
                          </div>
                          <ChevronRight size={18} color="#9ca3af" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                messages.length === 0 ? (
                  <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><MessageSquare size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No messages yet. Send one to your instructor below.</p></div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", maxHeight: "400px", overflowY: "auto", marginBottom: "1rem", padding: "0.5rem" }}>
                    {messages.map(m => (
                      <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: m.sender_id === userId ? "flex-end" : "flex-start" }}>
                        <div style={{ background: m.sender_id === userId ? theme : "#fff", border: m.sender_id === userId ? "none" : "1px solid #e5e7eb", color: m.sender_id === userId ? "#fff" : "#111", padding: "0.6rem 1rem", borderRadius: "14px", borderBottomRightRadius: m.sender_id === userId ? "2px" : "14px", borderBottomLeftRadius: m.sender_id !== userId ? "2px" : "14px", maxWidth: "80%" }}>
                          <div style={{ fontSize: "0.9rem", whiteSpace: "pre-wrap" }}>{m.content}</div>
                        </div>
                        <div style={{ fontSize: "0.65rem", color: "#9ca3af", marginTop: "0.2rem" }}>{new Date(m.created_at).toLocaleString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</div>
                      </div>
                    ))}
                  </div>
                )
              )}
              {section === "inbox" && (
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                  <input value={newMessage} onChange={(e) => setNewMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") sendMessage(); }} placeholder="Type a message to your instructor..." style={{ flex: 1, padding: "0.7rem 1rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", color: "#111", outline: "none", fontSize: "0.9rem" }} />
                  <button className="btn-primary" onClick={sendMessage} disabled={!newMessage.trim()} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Send size={15} /> Send</button>
                </div>
              )}
              {section === "announcements" && posts.filter(p => p.type === "announcement").length === 0 ? (
                <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><Megaphone size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No announcements yet.</p></div>
              ) : section === "announcements" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  {posts.filter(p => p.type === "announcement").map(p => (
                    <button key={p.id} className="as-class-row" onClick={() => { setSection("classes"); setActive(p); setActiveTab("content"); }} style={{ display: "flex", alignItems: "center", gap: "0.9rem", textAlign: "left", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", padding: "1rem 1.25rem", cursor: "pointer", width: "100%" }}>
                      <span style={{ width: "42px", height: "42px", borderRadius: "10px", background: "#fef3c715", color: "#f59e0b", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Megaphone size={20} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#111" }}>{p.title}</div>
                        <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>{new Date(p.created_at).toLocaleDateString()}</div>
                      </div>
                      <ChevronRight size={18} color="#9ca3af" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {/* ═══ LIVE SESSIONS / RECORDINGS ═══ */}
          {(section === "sessions" || section === "recordings") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>{section === "recordings" ? "Recordings" : "Live Sessions"}</h2>
              {events.length === 0 ? (
                <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><Video size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No sessions scheduled.</p></div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  {events.map(ev => {
                    const isToday_ = ev.starts_at && (() => { const d = new Date(ev.starts_at!); const n = new Date(); return d.getDate() === n.getDate() && d.getMonth() === n.getMonth(); })();
                    return (
                      <div key={ev.id} className="as-card" style={{ padding: "1.25rem 1.5rem", display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap", borderLeft: isToday_ ? "4px solid #ef4444" : "4px solid transparent" }}>
                        <span style={{ width: "50px", height: "50px", borderRadius: "13px", background: isToday_ ? "#fee2e2" : "#ede9fe", color: isToday_ ? "#ef4444" : "#8b5cf6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Video size={24} /></span>
                        <div style={{ flex: 1, minWidth: "180px" }}>
                          <div style={{ fontWeight: 700, color: "#111", fontSize: "1.05rem" }}>{ev.title}</div>
                          {ev.description && <div style={{ fontSize: "0.85rem", color: "#374151", marginTop: "0.2rem" }}>{ev.description}</div>}
                          <div style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: "0.3rem", display: "flex", alignItems: "center", gap: "0.4rem" }}><Calendar size={12} />{ev.starts_at ? new Date(ev.starts_at).toLocaleString() : "Time TBA"}</div>
                        </div>
                        {isToday_ && <span style={{ fontSize: "0.7rem", fontWeight: 800, background: "#fee2e2", color: "#ef4444", padding: "0.25rem 0.65rem", borderRadius: "999px", animation: "as-pulse 2s infinite" }}>● LIVE NOW</span>}
                        {ev.meeting_url && <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="btn-primary btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", textDecoration: "none", flexShrink: 0 }}><ExternalLink size={14} /> Join</a>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ FILES / NOTES ═══ */}
          {(section === "files" || section === "notes") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>Course Materials</h2>
              {posts.filter(p => p.file_url).length === 0 ? (
                <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}><FolderOpen size={40} style={{ opacity: 0.3, marginBottom: "0.75rem" }} /><p>No files shared yet.</p></div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "0.85rem" }}>
                  {posts.filter(p => p.file_url).map(p => (
                    <a key={p.id} href={p.file_url!} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "0.9rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "14px", padding: "1rem 1.25rem", textDecoration: "none", color: "#111", transition: "border-color .15s, transform .15s, box-shadow .15s" }}
                      onMouseEnter={e => { const el = e.currentTarget as HTMLAnchorElement; el.style.borderColor = theme; el.style.transform = "translateY(-2px)"; el.style.boxShadow = "0 8px 20px rgba(0,0,0,0.08)"; }}
                      onMouseLeave={e => { const el = e.currentTarget as HTMLAnchorElement; el.style.borderColor = "#e5e7eb"; el.style.transform = "none"; el.style.boxShadow = "none"; }}>
                      <span style={{ width: "44px", height: "44px", borderRadius: "12px", background: `${theme}15`, color: theme, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><FileText size={22} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.file_name || p.title}</div>
                        <div style={{ fontSize: "0.74rem", color: "#6b7280" }}>{new Date(p.created_at).toLocaleDateString()}</div>
                      </div>
                      <Download size={16} color={theme} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ ACHIEVEMENTS ═══ */}
          {(section === "achievements" || section === "leaderboard") && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>{section === "leaderboard" ? "Leaderboard" : "My Achievements"}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
                {[
                  { icon: "🎯", label: "Classes Completed", value: `${completedCount}/${totalPosts}`, unlocked: completedCount > 0, color: theme, desc: "Complete your first class" },
                  { icon: "📝", label: "Assignments Submitted", value: String(Object.keys(submissions).length), unlocked: Object.keys(submissions).length > 0, color: "#10b981", desc: "Submit your first assignment" },
                  { icon: "⭐", label: "Perfect Score", value: gradedSubs.some(s => s.score === 100) ? "Achieved!" : "Not yet", unlocked: gradedSubs.some(s => s.score === 100), color: "#f59e0b", desc: "Score 100% on an assignment" },
                  { icon: "🔥", label: "All Classes Done", value: totalPosts > 0 && completedCount === totalPosts ? "Done!" : `${completedCount}/${totalPosts}`, unlocked: totalPosts > 0 && completedCount === totalPosts, color: "#ef4444", desc: "Complete every class" },
                  { icon: "🏆", label: "High Achiever", value: avgScore !== null && avgScore >= 80 ? "Earned!" : "Score 80%+", unlocked: avgScore !== null && avgScore >= 80, color: "#8b5cf6", desc: "Maintain 80% average" },
                  { icon: "🎓", label: "Active Learner", value: completedCount >= 5 ? "Earned!" : `${completedCount}/5 classes`, unlocked: completedCount >= 5, color: "#0ea5e9", desc: "Complete 5 classes" },
                ].map((b, i) => (
                  <div key={i} className="as-card" style={{ padding: "1.5rem", textAlign: "center", opacity: b.unlocked ? 1 : 0.5, transition: "transform .2s, box-shadow .2s", cursor: b.unlocked ? "default" : "default" }}
                    onMouseEnter={e => b.unlocked && ((e.currentTarget as HTMLDivElement).style.transform = "translateY(-4px)")}
                    onMouseLeave={e => ((e.currentTarget as HTMLDivElement).style.transform = "none")}>
                    <div style={{ fontSize: "2.8rem", marginBottom: "0.6rem", filter: b.unlocked ? "none" : "grayscale(1)" }}>{b.icon}</div>
                    <div style={{ fontWeight: 800, color: "#111", fontSize: "0.9rem", marginBottom: "0.25rem" }}>{b.label}</div>
                    <div style={{ fontSize: "0.78rem", color: "#6b7280", marginBottom: "0.5rem" }}>{b.desc}</div>
                    <div style={{ fontSize: "1rem", fontWeight: 900, color: b.unlocked ? b.color : "#9ca3af" }}>{b.value}</div>
                    {b.unlocked && <div style={{ marginTop: "0.5rem", fontSize: "0.7rem", fontWeight: 800, background: `${b.color}15`, color: b.color, padding: "0.2rem 0.6rem", borderRadius: "999px", display: "inline-block" }}>✓ Unlocked</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══ ANALYTICS (NEW) ═══ */}
          {section === "analytics" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1.25rem" }}>My Learning Analytics</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
                {[
                  { label: "Classes Completed", value: completedCount, total: totalPosts, color: theme, icon: <BookOpen size={20} /> },
                  { label: "Avg Grade", value: avgScore ?? 0, total: 100, color: avgScore && avgScore >= 70 ? "#10b981" : "#ef4444", icon: <Star size={20} /> },
                  { label: "Submissions", value: Object.keys(submissions).length, total: Math.max(assignments.length, 1), color: "#8b5cf6", icon: <ClipboardList size={20} /> },
                  { label: "Sessions Scheduled", value: events.length, total: Math.max(events.length, 1), color: "#f59e0b", icon: <Video size={20} /> },
                ].map((s, i) => (
                  <div key={i} className="as-stat" style={{ flexDirection: "column", gap: "0.85rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                      <span style={{ color: s.color }}>{s.icon}</span>
                      <span style={{ fontSize: "1.6rem", fontWeight: 900, color: s.color }}>{s.value}</span>
                    </div>
                    <div style={{ width: "100%" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "#6b7280", marginBottom: "0.25rem" }}>
                        <span>{s.label}</span>
                        <span>{s.total > 0 ? `${Math.min(100, Math.round((s.value / s.total) * 100))}%` : "0%"}</span>
                      </div>
                      <div style={{ height: "6px", background: "#f3f4f6", borderRadius: "3px" }}>
                        <div style={{ height: "100%", width: `${s.total > 0 ? Math.min(100, Math.round((s.value / s.total) * 100)) : 0}%`, background: s.color, borderRadius: "3px", transition: "width 1s ease" }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Grade performance */}
              <div className="as-card" style={{ padding: "1.5rem", marginBottom: "1.25rem" }}>
                <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", fontSize: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><BarChart2 size={18} color={theme} /> Assignment Performance</h3>
                {gradedSubs.length === 0 ? (
                  <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>No grades yet. Submit assignments to see your performance chart.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {assignments.filter(a => submissions[a.id]?.graded).map((a, i) => {
                      const sub = submissions[a.id];
                      const pct = sub?.score && a.points ? Math.round((sub.score / a.points) * 100) : 0;
                      const g = gradeLetter(pct);
                      return (
                        <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <span style={{ width: "90px", fontSize: "0.72rem", color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 0 }}>{a.title}</span>
                          <div style={{ flex: 1, height: "24px", background: "#f3f4f6", borderRadius: "5px", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: `linear-gradient(90deg, ${g.color}55, ${g.color})`, borderRadius: "5px", transition: "width 1s ease", display: "flex", alignItems: "center", paddingLeft: "6px" }}>
                              {pct > 15 && <span style={{ fontSize: "0.65rem", fontWeight: 800, color: "#fff" }}>{pct}%</span>}
                            </div>
                          </div>
                          <span style={{ fontSize: "0.82rem", fontWeight: 900, color: g.color, background: g.bg, width: "28px", height: "24px", borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{g.letter}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Study habits & Attendance */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.25rem", alignItems: "start" }}>
                <div className="as-card" style={{ padding: "1.5rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", fontSize: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><Activity size={18} color="#8b5cf6" /> Study Habits</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {[
                      { label: "Estimated Study Time", value: `~${completedCount * 45}m`, note: `Based on ${completedCount} classes`, color: "#111" },
                      { label: "Completion Rate", value: `${progressPct}%`, note: `${completedCount} of ${totalPosts}`, color: theme },
                      { label: "Assignment Rate", value: `${assignments.length > 0 ? Math.round((Object.keys(submissions).length / assignments.length) * 100) : 0}%`, note: "Submitted", color: "#10b981" },
                    ].map((s, i) => (
                      <div key={i} style={{ padding: "0.75rem 1rem", background: "#f9fafb", borderRadius: "12px", border: "1px solid #f3f4f6", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: "0.73rem", color: "#6b7280" }}>{s.label}</div>
                          <div style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: "0.15rem" }}>{s.note}</div>
                        </div>
                        <div style={{ fontSize: "1.2rem", fontWeight: 900, color: s.color }}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="as-card" style={{ padding: "1.5rem" }}>
                  <h3 style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", fontSize: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}><CheckCircle size={18} color="#10b981" /> Attendance Log</h3>
                  {attendance.length === 0 ? (
                    <div style={{ textAlign: "center", color: "#6b7280", padding: "2rem 0" }}><Calendar size={24} style={{ opacity: 0.3, marginBottom: "0.5rem" }} /><p style={{ fontSize: "0.85rem" }}>No attendance recorded yet.</p></div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {attendance.slice(0, 5).map(att => (
                        <div key={att.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px" }}>
                          <span style={{ fontSize: "0.8rem", color: "#374151", fontWeight: 600 }}>{new Date(att.marked_at).toLocaleDateString()}</span>
                          <span style={{ fontSize: "0.72rem", fontWeight: 800, background: att.status === "present" ? "#d1fae5" : att.status === "absent" ? "#fee2e2" : att.status === "late" ? "#fef3c7" : "#f3f4f6", color: att.status === "present" ? "#065f46" : att.status === "absent" ? "#991b1b" : att.status === "late" ? "#92400e" : "#374151", padding: "0.2rem 0.6rem", borderRadius: "999px", textTransform: "capitalize" }}>{att.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ═══ AI HELP (NEW) ═══ */}
          {section === "about" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>About {school.name}</h2>
              {school.about ? <div className="lessonRichContent as-card" style={{ padding: "1.75rem" }} dangerouslySetInnerHTML={{ __html: school.about }} /> : <div className="as-card" style={{ padding: "3rem", textAlign: "center", color: "#6b7280" }}>No description added yet.</div>}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.85rem", marginTop: "1rem" }}>
                {school.category && <div className="as-card" style={{ padding: "1rem" }}><div style={{ fontSize: "0.72rem", color: "#6b7280" }}>Category</div><div style={{ fontWeight: 700, color: "#111", marginTop: "0.2rem" }}>{school.category}</div></div>}
                <div className="as-card" style={{ padding: "1rem" }}><div style={{ fontSize: "0.72rem", color: "#6b7280" }}>Total Classes</div><div style={{ fontWeight: 700, color: "#111", marginTop: "0.2rem" }}>{totalPosts}</div></div>
                <div className="as-card" style={{ padding: "1rem" }}><div style={{ fontSize: "0.72rem", color: "#6b7280" }}>Live Sessions</div><div style={{ fontWeight: 700, color: "#111", marginTop: "0.2rem" }}>{events.length}</div></div>
                <div className="as-card" style={{ padding: "1rem" }}><div style={{ fontSize: "0.72rem", color: "#6b7280" }}>Assignments</div><div style={{ fontWeight: 700, color: "#111", marginTop: "0.2rem" }}>{assignments.length}</div></div>
              </div>
            </div>
          )}

          {/* ═══ PEOPLE ═══ */}
          {section === "people" && (
            <div style={{ maxWidth: "900px" }} className="as-section">
              <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#111", marginBottom: "1rem" }}>People</h2>
              <div className="as-card" style={{ padding: "1.5rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem", paddingBottom: "1rem", borderBottom: "1px solid #e5e7eb", marginBottom: "1rem" }}>
                  <div style={{ width: "52px", height: "52px", borderRadius: "14px", background: `linear-gradient(135deg, ${theme}, ${theme}88)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: "1.4rem" }}>{school.name.charAt(0)}</div>
                  <div><div style={{ fontWeight: 800, color: "#111" }}>Instructor</div><div style={{ fontSize: "0.85rem", color: "#6b7280" }}>{school.name}</div></div>
                  <span style={{ marginLeft: "auto", fontSize: "0.72rem", fontWeight: 700, background: `${theme}15`, color: theme, padding: "0.25rem 0.65rem", borderRadius: "999px" }}>Owner</span>
                </div>
                {members.length === 0 ? (
                  <p style={{ color: "#6b7280", fontSize: "0.85rem" }}>No other students are enrolled yet.</p>
                ) : (
                  <div>
                    <h3 style={{ fontSize: "0.9rem", fontWeight: 800, color: "#111", marginBottom: "0.75rem" }}>Classmates ({members.length})</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
                      {members.map(m => (
                        <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "0.8rem", padding: "0.75rem", background: "#f8f9fc", borderRadius: "10px", border: "1px solid #e5e7eb" }}>
                          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "#e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.85rem", color: "#6b7280", flexShrink: 0 }}>{(m.student_name || "S").charAt(0).toUpperCase()}</div>
                          <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.student_name || "Student"}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACTIVE QUIZ OVERLAY */}
          {activeQuiz && (
            <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
              <div style={{ background: "#fff", width: "100%", maxWidth: "700px", borderRadius: "16px", maxHeight: "90vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 20px 40px rgba(0,0,0,0.2)" }}>
                <div style={{ padding: "1.5rem", borderBottom: "1px solid #f3f4f6", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fafafa" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 900 }}>{activeQuiz.title}</h3>
                    <div style={{ fontSize: "0.8rem", color: "#6b7280", marginTop: "0.2rem" }}>{((activeQuiz.quiz_data_json) || []).length} Questions · {activeQuiz.points || 100} Points</div>
                  </div>
                  <button onClick={() => setActiveQuiz(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#6b7280" }}><X size={20} /></button>
                </div>
                <div style={{ flex: 1, overflowY: "auto", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                  {((activeQuiz.quiz_data_json) || []).map((q: any, i: number) => (
                    <div key={i} style={{ padding: "1.25rem", background: "#f8f9fc", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
                      <div style={{ fontWeight: 800, color: "#111", marginBottom: "1rem", fontSize: "1.05rem" }}>{i + 1}. {q.q}</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                        {q.options.map((opt: string, oi: number) => (
                          <label key={oi} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem", background: "#fff", borderRadius: "8px", border: quizAnswers[i] === oi ? `2px solid ${theme}` : "1px solid #d1d5db", cursor: "pointer" }}>
                            <input type="radio" name={`quiz-${i}`} checked={quizAnswers[i] === oi} onChange={() => { const n = [...quizAnswers]; n[i] = oi; setQuizAnswers(n); }} style={{ margin: 0 }} />
                            <span style={{ fontSize: "0.95rem", color: "#111", fontWeight: quizAnswers[i] === oi ? 700 : 400 }}>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ padding: "1.25rem 1.5rem", borderTop: "1px solid #f3f4f6", display: "flex", justifyContent: "flex-end", background: "#fafafa" }}>
                  <button className="btn-primary" onClick={() => submitAssignment(activeQuiz, "", null)} disabled={quizAnswers.includes(-1)} style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", padding: "0.7rem 1.5rem" }}>
                    <CheckCircle size={16} /> Submit Quiz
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
