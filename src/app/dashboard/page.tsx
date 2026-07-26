"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from 'next/image';
import styles from "./dashboard.module.css";
import { useCourses } from "@/context/CourseContext";
import { CheckCircle, Edit3, Video, MessageCircle, BookOpen, Award, TrendingUp, Clock, Play, FileText, CheckCircle2, ChevronRight, Bell, CalendarClock, Download, Hand, Flame, Crown, ClipboardList, Zap, Star, Folder, Compass, Sparkles, GraduationCap, Coins, Rocket, Loader2, Target, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Afterschool, AfterschoolAssignment, AfterschoolSubmission, AfterschoolEvent } from "@/lib/afterschool";

export default function Dashboard() {
  const { courses, activeCourseId, setActiveCourseId, enrolledCourseIds, loading: coursesLoading } = useCourses();
  const myCourses = courses.filter((c) => enrolledCourseIds.includes(c.id));
  const currentCourse = myCourses.find((c) => c.id === activeCourseId) || myCourses[0];
  const [userName, setUserName] = useState("Student");
  
  // Afterschool Data
  const [afterschools, setAfterschools] = useState<Afterschool[]>([]);
  const [asAssignments, setAsAssignments] = useState<AfterschoolAssignment[]>([]);
  const [asSubmissions, setAsSubmissions] = useState<AfterschoolSubmission[]>([]);
  const [asEvents, setAsEvents] = useState<AfterschoolEvent[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Recent Activity
  const [recentActivity, setRecentActivity] = useState<{ icon: any; text: string; time: string }[]>([]);

  async function loadAfterschoolData(userId: string) {
    // 1. Get enrolled afterschools
    const { data: members } = await supabase.from("afterschool_members").select("afterschool_id").eq("student_id", userId).eq("status", "approved");
    const schoolIds = (members || []).map((m: any) => m.afterschool_id);
    
    if (schoolIds.length > 0) {
      const [{ data: schools }, { data: assigns }, { data: subs }, { data: evts }] = await Promise.all([
        supabase.from("afterschools").select("*").in("id", schoolIds),
        supabase.from("afterschool_assignments").select("*").in("afterschool_id", schoolIds),
        supabase.from("afterschool_submissions").select("*").eq("student_id", userId),
        supabase.from("afterschool_events").select("*").in("afterschool_id", schoolIds).gte("starts_at", new Date().toISOString())
      ]);
      setAfterschools((schools as Afterschool[]) || []);
      setAsAssignments((assigns as AfterschoolAssignment[]) || []);
      setAsSubmissions((subs as AfterschoolSubmission[]) || []);
      setAsEvents((evts as AfterschoolEvent[]) || []);
    }
  }

  async function loadRecentActivity(userId: string) {
    const [{ data: quizzes }, { data: exams }, { data: certs }, { data: subs }] = await Promise.all([
      supabase.from("quiz_results").select("score, passed, attempted_at").eq("student_id", userId).order("attempted_at", { ascending: false }).limit(5),
      supabase.from("exam_results").select("score, passed, created_at").eq("student_id", userId).order("created_at", { ascending: false }).limit(5),
      supabase.from("certificates").select("cert_title, issued_date").eq("student_id", userId).order("issued_date", { ascending: false }).limit(5),
      supabase.from("submissions").select("assignment, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    ]);

    const rel = (iso: string) => {
      const diff = Date.now() - new Date(iso).getTime();
      const m = Math.max(1, Math.floor(diff / 60000));
      if (m < 60) return `${m}m ago`;
      if (m < 1440) return `${Math.floor(m / 60)}h ago`;
      return `${Math.floor(m / 1440)}d ago`;
    };

    const items: { icon: any; text: string; time: string; ts: number }[] = [];
    (quizzes || []).forEach((q: any) => q.attempted_at && items.push({ icon: <CheckCircle2 size={18} />, text: `${q.passed ? "Passed" : "Attempted"} a quiz · ${q.score}%`, time: rel(q.attempted_at), ts: new Date(q.attempted_at).getTime() }));
    (exams || []).forEach((e: any) => e.created_at && items.push({ icon: <ClipboardList size={18} />, text: `${e.passed ? "Passed" : "Took"} an exam · ${e.score}%`, time: rel(e.created_at), ts: new Date(e.created_at).getTime() }));
    (certs || []).forEach((c: any) => c.issued_date && items.push({ icon: <Award size={18} />, text: `Earned "${c.cert_title || "Certificate"}"`, time: rel(c.issued_date), ts: new Date(c.issued_date).getTime() }));
    (subs || []).forEach((s: any) => s.created_at && items.push({ icon: <Edit3 size={18} />, text: `Submitted "${s.assignment || "an assignment"}"`, time: rel(s.created_at), ts: new Date(s.created_at).getTime() }));

    items.sort((a, b) => b.ts - a.ts);
    setRecentActivity(items.slice(0, 6).map(({ icon, text, time }) => ({ icon, text, time })));
  }

  useEffect(() => {
    async function init() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const name = user.user_metadata?.first_name || user.user_metadata?.full_name?.split(" ")[0] || user.email?.split("@")[0] || "Student";
        setUserName(name);
        await Promise.all([loadAfterschoolData(user.id), loadRecentActivity(user.id)]);
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setDataLoading(false);
      }
    }
    void init();
  }, []);

  const loading = coursesLoading || dataLoading;
  const isNewStudent = !loading && myCourses.length === 0 && afterschools.length === 0;

  // ── CORE STATS ───────────────────────────────────────────────────────────────
  const activeCoursesCount = myCourses.length + afterschools.length;
  let completedModulesCount = 0;
  let totalModulesCount = 0;
  let issuedCertsCount = 0;
  let completedLessons = 0;
  let totalLessons = 0;

  myCourses.forEach((c) => {
    c.levels?.forEach((l) => {
      if (l.certification?.issued) issuedCertsCount++;
      l.modules?.forEach((m) => {
        totalModulesCount++;
        const allDone = m.lessons?.length > 0 && m.lessons.every((lsn) => lsn.done);
        if (allDone) completedModulesCount++;
        m.lessons?.forEach(lsn => {
          totalLessons++;
          if (lsn.done) completedLessons++;
        });
      });
    });
  });

  // ── GPA CALCULATION ─────────────────────────────────────────────────────────
  let totalScore = 0;
  let gradeCount = 0;
  
  // 1. From platform exams
  myCourses.forEach(c => c.levels?.forEach(l => l.exams?.forEach(e => {
    if (e.status === "passed" || e.status === "failed") {
      totalScore += e.score || 0;
      gradeCount++;
    }
  })));
  
  // 2. From afterschool assignments
  asSubmissions.forEach(sub => {
    if (sub.graded && sub.score !== null) {
      const assignment = asAssignments.find(a => a.id === sub.assignment_id);
      if (assignment?.points) {
        totalScore += Math.round((sub.score / assignment.points) * 100);
        gradeCount++;
      }
    }
  });

  const overallAvg = gradeCount > 0 ? Math.round(totalScore / gradeCount) : 0;
  const gpa = overallAvg >= 90 ? "4.0" : overallAvg >= 80 ? "3.0" : overallAvg >= 70 ? "2.0" : overallAvg >= 60 ? "1.0" : "0.0";
  const gpaLetter = overallAvg >= 90 ? "A" : overallAvg >= 80 ? "B" : overallAvg >= 70 ? "C" : overallAvg >= 60 ? "D" : "F";
  const gpaColor = overallAvg >= 80 ? "var(--accent-green)" : overallAvg >= 70 ? "var(--accent-gold)" : "var(--accent-red)";

  // ── UPCOMING TASKS & EXAMS ──────────────────────────────────────────────────
  const allPlatformExams: { courseId: string; courseTitle: string; exam: any }[] = [];
  myCourses.forEach((c) => c.levels?.forEach((l) => l.exams?.forEach((e) => {
    if ((e as any).status === "locked" || (e as any).status === "open" || e.status === "failed") {
      allPlatformExams.push({ courseId: c.id, courseTitle: c.title, exam: e });
    }
  })));

  const pendingAssignments = asAssignments.filter(a => !asSubmissions.some(s => s.assignment_id === a.id));
  const upcomingEvents = asEvents.filter(e => e.starts_at && new Date(e.starts_at) > new Date()).sort((a,b) => new Date(a.starts_at!).getTime() - new Date(b.starts_at!).getTime());

  // ── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div className={styles.page}>
      <style>{`
        @keyframes as-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.8; transform: scale(1.05); } }
        .stat-ring { position: relative; width: 64px; height: 64px; flex-shrink: 0; }
        .stat-ring svg { transform: rotate(-90deg); }
        .stat-ring circle.bg { fill: none; stroke: var(--primary-border); stroke-width: 6; }
        .stat-ring circle.fg { fill: none; stroke: currentColor; stroke-width: 6; stroke-dasharray: 163.36; stroke-linecap: round; transition: stroke-dashoffset 1.5s ease-out; }
      `}</style>
      
      {/* Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.headerTitle}>
            {isNewStudent ? <>Welcome to Tomorrow Skills, {userName}! <Hand size={24} style={{ display: "inline", verticalAlign: "middle" }} /></> : <>Welcome back, {userName}! <Hand size={24} style={{ display: "inline", verticalAlign: "middle" }} /></>}
          </h1>
          <p className={styles.headerSubtitle}>
            {isNewStudent ? <>Let&apos;s find your first course and start the journey. <Rocket size={16} style={{ display: "inline", verticalAlign: "middle" }} /></> : <>Keep up the great momentum! <Flame size={16} style={{ display: "inline", verticalAlign: "middle" }} /></>}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          {isNewStudent ? (
            <Link href="/catalog" className="btn-primary" style={{ fontSize: "0.9rem", padding: "0.55rem 1.1rem" }}>Browse Catalog →</Link>
          ) : (
            <Link href="/dashboard/learn" className="btn-primary" style={{ fontSize: "0.9rem", padding: "0.55rem 1.1rem" }}>Resume Learning →</Link>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", padding: "5rem", color: "var(--text-muted)" }}>
          <Loader2 size={30} className="animate-spin" />
        </div>
      ) : isNewStudent ? (
        <NewStudentWelcome />
      ) : (
        <>
          {/* Enhanced Stats Row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
            
            {/* GPA Card */}
            <div className={styles.statCard} style={{ display: "flex", alignItems: "center", gap: "1.25rem", padding: "1.5rem" }}>
              <div className="stat-ring" style={{ color: gpaColor }}>
                <svg width="64" height="64">
                  <circle cx="32" cy="32" r="26" className="bg" />
                  <circle cx="32" cy="32" r="26" className="fg" style={{ strokeDashoffset: 163.36 - ((overallAvg / 100) * 163.36) }} />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "1.2rem", color: gpaColor }}>{gpaLetter}</div>
              </div>
              <div>
                <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.25rem" }}>Overall GPA</div>
                <div style={{ fontSize: "1.8rem", fontWeight: 900, color: "var(--text-main)", lineHeight: 1 }}>{gpa} <span style={{ fontSize: "1rem", color: "var(--text-muted)", fontWeight: 600 }}>({overallAvg}%)</span></div>
              </div>
            </div>

            {/* Courses / Afterschools Card */}
            <div className={styles.statCard} style={{ display: "flex", alignItems: "center", gap: "1.25rem", padding: "1.5rem" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "16px", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <BookOpen size={28} />
              </div>
              <div>
                <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.25rem" }}>Enrolled</div>
                <div style={{ fontSize: "1.8rem", fontWeight: 900, color: "var(--text-main)", lineHeight: 1 }}>{activeCoursesCount} <span style={{ fontSize: "1rem", color: "var(--text-muted)", fontWeight: 600 }}>Classes</span></div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>{myCourses.length} Courses · {afterschools.length} Schools</div>
              </div>
            </div>

            {/* Upcoming Tests / Assignments Card */}
            <div className={styles.statCard} style={{ display: "flex", alignItems: "center", gap: "1.25rem", padding: "1.5rem" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "16px", background: "var(--accent-gold-dim)", color: "var(--accent-gold)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Target size={28} />
              </div>
              <div>
                <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.25rem" }}>Action Needed</div>
                <div style={{ fontSize: "1.8rem", fontWeight: 900, color: "var(--text-main)", lineHeight: 1 }}>{allPlatformExams.length + pendingAssignments.length} <span style={{ fontSize: "1rem", color: "var(--text-muted)", fontWeight: 600 }}>Items</span></div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>{allPlatformExams.length} Exams · {pendingAssignments.length} Assignments</div>
              </div>
            </div>

          </div>

          <div className={styles.mainGrid}>
            <div className={styles.leftCol}>
              {/* Continue Learning */}
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}><BookOpen size={20} style={{ marginRight: "0.5rem", verticalAlign: "middle", display: "inline" }} /> Continue Learning</h2>
                
                {currentCourse && (
                  <div className={styles.currentCourse} style={{ marginBottom: "1rem" }}>
                    <div className={styles.currentCourseTop}>
                      <div>
                        <span className="badge badge-blue">Platform Course</span>
                        <h3 className={styles.currentCourseTitle}>{currentCourse.title}</h3>
                      </div>
                      <Link href="/dashboard/learn" className="btn-primary btn-sm">Continue →</Link>
                    </div>
                    <div className={styles.currentCourseProgress}>
                      {(() => {
                        let total = 0; let done = 0;
                        currentCourse.levels?.forEach(l => l.modules?.forEach(m => m.lessons?.forEach(lsn => { total++; if (lsn.done) done++; })));
                        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                        return (
                          <>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                              <span>Overall Progress</span><span style={{ color: "var(--accent-electric)", fontWeight: 700 }}>{pct}%</span>
                            </div>
                            <div className="progress-bar">
                              <div className="progress-fill" style={{ width: `${pct}%` }}></div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Show recent afterschools */}
                {afterschools.slice(0, 2).map(school => (
                  <div key={school.id} className={styles.currentCourse} style={{ marginBottom: "1rem", background: "var(--primary-card)", border: `1px solid ${school.theme_color || 'var(--primary-border)'}` }}>
                    <div className={styles.currentCourseTop}>
                      <div>
                        <span className="badge badge-blue" style={{ background: `${school.theme_color || '#4f46e5'}15`, color: school.theme_color || '#4f46e5' }}>Afterschool</span>
                        <h3 className={styles.currentCourseTitle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          {school.logo_url ? <Image src={school.logo_url || '/logo.jpg'} alt={school.name || 'Afterschool'} width={24} height={24} style={{ borderRadius: 6 }} unoptimized /> : null}
                          {school.name}
                        </h3>
                      </div>
                      <Link href={`/afterschool/${school.slug}`} className="btn-primary btn-sm" style={{ background: school.theme_color || "var(--accent-electric)", borderColor: school.theme_color || "var(--accent-electric)", color: "#fff" }}>Enter Classroom →</Link>
                    </div>
                    {pendingAssignments.filter(a => a.afterschool_id === school.id).length > 0 && (
                      <div style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "#f59e0b", fontWeight: 600 }}>
                        <AlertCircle size={14} /> {pendingAssignments.filter(a => a.afterschool_id === school.id).length} pending assignment(s)
                      </div>
                    )}
                  </div>
                ))}
                
                {myCourses.length === 0 && afterschools.length === 0 && (
                  <div style={{ background: "var(--primary-card)", padding: "2rem", borderRadius: "12px", textAlign: "center", color: "var(--text-muted)", border: "1px solid var(--primary-border)" }}>
                    No active classes found. Explore the catalog or Afterschool!
                  </div>
                )}
              </section>

              {/* Aggregated Upcoming Tasks (Exams & Assignments) */}
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}><CalendarClock size={20} style={{ marginRight: "0.5rem", verticalAlign: "middle", display: "inline" }} /> Upcoming Tasks & Tests</h2>
                {(allPlatformExams.length === 0 && pendingAssignments.length === 0 && upcomingEvents.length === 0) ? (
                  <div style={{ background: "var(--primary-card)", padding: "1.5rem", borderRadius: "12px", textAlign: "center", color: "var(--text-muted)", fontSize: "0.9rem", border: "1px dashed var(--primary-border)" }}>
                    All caught up! No upcoming tasks.
                  </div>
                ) : (
                  <div className={styles.examsList} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    
                    {/* Live Sessions */}
                    {upcomingEvents.map((ev, i) => {
                      const s = afterschools.find(x => x.id === ev.afterschool_id);
                      return (
                        <div key={`ev-${i}`} className={styles.examCard} style={{ borderLeft: "4px solid #8b5cf6" }}>
                          <div className={styles.examLeft}>
                            <span style={{ width: 40, height: 40, borderRadius: 10, background: "#ede9fe", color: "#8b5cf6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Video size={20} /></span>
                            <div>
                              <h4 className={styles.examTitle}>{ev.title}</h4>
                              <p className={styles.examMeta} style={{ color: "#8b5cf6", fontWeight: 600 }}>{s?.name} · Live Session · {new Date(ev.starts_at!).toLocaleString()}</p>
                            </div>
                          </div>
                          {ev.meeting_url && <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="btn-primary btn-sm" style={{ background: "#8b5cf6", borderColor: "#8b5cf6", color: "#fff", animation: "as-pulse 2s infinite" }}>Join Now</a>}
                        </div>
                      )
                    })}

                    {/* Platform Exams */}
                    {allPlatformExams.map((e, i) => (
                      <div key={`ex-${i}`} className={styles.examCard} style={{ borderLeft: "4px solid var(--accent-purple)" }}>
                        <div className={styles.examLeft}>
                          <span style={{ width: 40, height: 40, borderRadius: 10, background: "var(--accent-purple-dim)", color: "var(--accent-purple)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><FileText size={20} /></span>
                          <div>
                            <h4 className={styles.examTitle}>{e.exam.title}</h4>
                            <p className={styles.examMeta}>{e.courseTitle} · Course Exam · {e.exam.passingScore}% to pass</p>
                          </div>
                        </div>
                        <Link href="/dashboard/exams" className="btn-outline btn-sm">Prepare</Link>
                      </div>
                    ))}

                    {/* Afterschool Assignments */}
                    {pendingAssignments.map((a, i) => {
                      const s = afterschools.find(x => x.id === a.afterschool_id);
                      return (
                        <div key={`asg-${i}`} className={styles.examCard} style={{ borderLeft: "4px solid var(--accent-gold)" }}>
                          <div className={styles.examLeft}>
                            <span style={{ width: 40, height: 40, borderRadius: 10, background: "var(--accent-gold-dim)", color: "var(--accent-gold)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ClipboardList size={20} /></span>
                            <div>
                              <h4 className={styles.examTitle}>{a.title}</h4>
                              <p className={styles.examMeta}>{s?.name} · Assignment {a.due_date && `· Due ${new Date(a.due_date).toLocaleDateString()}`}</p>
                            </div>
                          </div>
                          <Link href={`/afterschool/${s?.slug}`} className="btn-outline btn-sm">View Work</Link>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>

            <div className={styles.rightCol}>
              {/* Quick Actions */}
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}><Zap size={20} style={{ marginRight: "0.5rem", verticalAlign: "middle", display: "inline" }} /> Quick Actions</h2>
                <div className={styles.quickActions}>
                  {[
                    { icon: <Compass size={18} />, label: "Browse Catalog", href: "/catalog", color: "var(--accent-electric)" },
                    { icon: <GraduationCap size={18} />, label: "Join Afterschool", href: "/afterschool", color: "var(--accent-purple)" },
                    { icon: <FileText size={18} />, label: "Practice Exams", href: "/dashboard/exams", color: "var(--accent-gold)" },
                    { icon: <MessageCircle size={18} />, label: "Messages", href: "/dashboard/messages", color: "var(--accent-green)" },
                  ].map((a, i) => (
                    <Link key={i} href={a.href} className={styles.quickAction}>
                      <span style={{ color: a.color, display: "flex" }}>{a.icon}</span>
                      <span style={{ fontWeight: 600 }}>{a.label}</span>
                      <span className={styles.quickArrow}><ChevronRight size={16} /></span>
                    </Link>
                  ))}
                </div>
              </section>

              {/* Activity Feed */}
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}><Clock size={20} style={{ marginRight: "0.5rem", verticalAlign: "middle", display: "inline" }} /> Recent Activity</h2>
                <div className={styles.activityList}>
                  {recentActivity.length === 0 ? (
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", padding: "1rem", textAlign: "center", background: "var(--primary-card)", borderRadius: "12px", border: "1px dashed var(--primary-border)" }}>No activity yet.</p>
                  ) : recentActivity.map((a, i) => (
                    <div key={i} className={styles.activityItem} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem", marginBottom: "0.5rem" }}>
                      <span className={styles.activityIcon}>{a.icon}</span>
                      <div>
                        <p className={styles.activityText} style={{ fontWeight: 600, color: "var(--text-main)", fontSize: "0.9rem" }}>{a.text}</p>
                        <span className={styles.activityTime} style={{ fontSize: "0.75rem" }}>{a.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Achievements Overview */}
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}><Star size={20} style={{ marginRight: "0.5rem", verticalAlign: "middle", display: "inline" }} /> Achievements</h2>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div style={{ background: "var(--primary-card)", border: `1px solid ${issuedCertsCount > 0 ? "rgba(232,184,75,0.4)" : "var(--primary-border)"}`, borderRadius: "12px", padding: "1.25rem 1rem", textAlign: "center", opacity: issuedCertsCount > 0 ? 1 : 0.6 }}>
                    <Award size={36} color="var(--accent-gold)" style={{ marginBottom: "0.5rem" }} />
                    <div style={{ fontSize: "0.9rem", fontWeight: 800, color: "var(--text-main)" }}>Certified</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>{issuedCertsCount} Earned</div>
                  </div>
                  <div style={{ background: "var(--primary-card)", border: `1px solid ${completedModulesCount > 0 ? "rgba(16,185,129,0.4)" : "var(--primary-border)"}`, borderRadius: "12px", padding: "1.25rem 1rem", textAlign: "center", opacity: completedModulesCount > 0 ? 1 : 0.6 }}>
                    <CheckCircle2 size={36} color="var(--accent-green)" style={{ marginBottom: "0.5rem" }} />
                    <div style={{ fontSize: "0.9rem", fontWeight: 800, color: "var(--text-main)" }}>Modules</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>{completedModulesCount}/{totalModulesCount}</div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function NewStudentWelcome() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginTop: "0.5rem" }}>
      <div style={{ position: "relative", overflow: "hidden", borderRadius: "24px", padding: "3rem 2.5rem", background: "linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #0ea5e9 100%)", color: "#fff", boxShadow: "0 20px 40px -15px rgba(79,70,229,0.4)" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.18, backgroundImage: "radial-gradient(circle at 20% 20%, #fff 1px, transparent 1px), radial-gradient(circle at 80% 60%, #fff 1px, transparent 1px)", backgroundSize: "40px 40px, 60px 60px" }} />
        <div style={{ position: "relative", maxWidth: "640px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "rgba(255,255,255,0.2)", padding: "0.4rem 1rem", borderRadius: "999px", fontSize: "0.8rem", fontWeight: 800, marginBottom: "1.25rem", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            <Sparkles size={14} /> Your learning starts here
          </span>
          <h2 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", fontWeight: 900, lineHeight: 1.15, letterSpacing: "-0.02em", marginBottom: "1rem" }}>
            You don&apos;t have any classes yet.
          </h2>
          <p style={{ fontSize: "1.1rem", color: "rgba(255,255,255,0.9)", lineHeight: 1.6, marginBottom: "2rem" }}>
            Browse the platform catalog for self-paced courses, or join an independent Afterschool taught by real mentors.
          </p>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <Link href="/catalog" className="btn-primary btn-lg" style={{ background: "#fff", color: "#4f46e5", display: "inline-flex", alignItems: "center", gap: "0.5rem", fontWeight: 900, padding: "0.85rem 1.5rem", borderRadius: "12px", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.2)" }}>
              <Compass size={18} /> Browse Catalog
            </Link>
            <Link href="/afterschool" className="btn-lg" style={{ background: "rgba(255,255,255,0.15)", color: "#fff", border: "2px solid rgba(255,255,255,0.35)", display: "inline-flex", alignItems: "center", gap: "0.5rem", fontWeight: 800, borderRadius: "12px", padding: "0.85rem 1.5rem", textDecoration: "none", backdropFilter: "blur(8px)" }}>
              <GraduationCap size={18} /> Find an Afterschool
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
