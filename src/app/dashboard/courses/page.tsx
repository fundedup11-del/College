"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./courses.module.css";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";
import { DynamicIcon } from "@/components/DynamicIcon";
import { BookOpen, Crown, User, Clock, Video, Signal, Package, ClipboardList, Wrench, ClipboardCheck, Users, Star } from "lucide-react";

export default function CoursesPage() {
  const { courses, setActiveCourseId, enrolledCourseIds } = useCourses();
  const router = useRouter();
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const handleContinue = (courseId: string) => {
    setActiveCourseId(courseId);
    router.push("/dashboard/learn");
  };

  const handleEnroll = async (courseId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent("/dashboard/courses")}`);
      return;
    }
    setEnrolling(courseId);
    const { data: { session } } = await supabase.auth.getSession();
    try {
      const res = await fetch("/api/coins/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActiveCourseId(courseId);
        router.push("/dashboard/learn");
      } else if (data.insufficient) {
        showToast("Not enough T-Coins — earn more in your Wallet (daily bonus, referrals).");
      } else {
        showToast(data.error || "Could not enroll. Please try again.");
      }
    } catch {
      showToast("Network error. Please try again.");
    } finally {
      setEnrolling(null);
    }
  };

  const activeCourses = courses.filter(c => enrolledCourseIds.includes(c.id));

  return (
    <div className={styles.page}>
      {toast && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>{toast}</div>
      )}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}><BookOpen size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> My Courses</h1>
          <p className={styles.subtitle}>Your enrolled courses and the full curriculum path</p>
        </div>
      </div>

      {/* Active enrollment */}
      <div className={styles.activeSection}>
        <h2 className={styles.sectionLabel}>Currently Enrolled ({activeCourses.length})</h2>
        <div className={styles.activeGrid}>
          {activeCourses.map((c, i) => {
            const totalLessons = c.levels?.reduce((sum, l) => sum + (l.modules?.reduce((s, m) => s + (m.lessons?.length || 0), 0) || 0), 0) || c.lessonsCount;
            const completedLessons = c.levels?.reduce((sum, l) => sum + (l.modules?.reduce((s, m) => s + (m.lessons?.filter(ls => ls.done).length || 0), 0) || 0), 0) || 0;
            const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
            return (
              <div key={c.id} className={styles.activeCard}>
                <div className={styles.activeCardLeft}>
                  <div className={styles.activeIcon} style={{ background: `${c.color}18`, color: c.color }}><DynamicIcon name={c.icon} size={32} /></div>
                  <div>
                    <span className="badge badge-blue">{c.code}</span>
                    <h3 className={styles.activeTitle}>{c.title}</h3>
                    <p className={styles.activeMeta}><User size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {c.instructor} · <Clock size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {c.duration} · <Video size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalLessons} lessons</p>
                    <div className={styles.activeProgress}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "0.4rem" }}>
                        <span className="text-secondary">Progress</span>
                        <span style={{ color: c.color }}>{progressPct}%</span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progressPct}%`, background: `linear-gradient(90deg, ${c.color}, ${c.color}99)` }}></div>
                      </div>
                    </div>
                  </div>
                </div>
                <button className="btn-primary btn-sm" onClick={() => handleContinue(c.id)}>Continue →</button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full curriculum */}
      <div>
        <h2 className={styles.sectionLabel}>All Available Courses ({courses.length})</h2>
        <div className={styles.curriculumList}>
          {courses.map((c, i) => {
            const totalLessons = c.levels?.reduce((sum, l) => sum + (l.modules?.reduce((s, m) => s + (m.lessons?.length || 0), 0) || 0), 0) || c.lessonsCount;
            const totalModules = c.levels?.reduce((sum, l) => sum + (l.modules?.length || 0), 0) || 0;
            const totalAssignments = c.levels?.reduce((sum, l) => sum + (l.assignments?.length || 0), 0) || 0;
            const totalProjects = c.levels?.reduce((sum, l) => sum + ((l.projects || []).length), 0) || 0;
            const totalExams = c.levels?.reduce((sum, l) => sum + (l.exams?.length || 0), 0) || 0;
            const isEnrolled = enrolledCourseIds.includes(c.id);
            return (
              <div key={c.id} className={`${styles.currCard} ${isEnrolled ? styles.currCardActive : ""}`}>
                <div className={styles.currLeft}>
                  <div className={styles.currIcon} style={{ background: `${c.color}18`, color: c.color }}><DynamicIcon name={c.icon} size={24} /></div>
                  <div>
                    <div className={styles.currMeta}>
                      <span className="badge badge-blue">{c.code}</span>
                      <span className={styles.currCode}>{c.duration}</span>
                      {isEnrolled && <span className="badge badge-green">✓ Enrolled</span>}
                    </div>
                    <h3 className={styles.currTitle}>{c.title}</h3>
                    <div className={styles.currDetails}>
                      <span><Signal size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {c.levels?.length || 0} levels</span>
                      <span><Package size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalModules} modules</span>
                      <span><Video size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalLessons} lessons</span>
                      <span><ClipboardList size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalAssignments} assignments</span>
                      <span><Wrench size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalProjects} projects</span>
                      <span><ClipboardCheck size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {totalExams} exams</span>
                      <span><Users size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {c.enrolled?.toLocaleString()} enrolled</span>
                      <span><Star size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {c.rating}</span>
                    </div>
                  </div>
                </div>
                <div className={styles.currRight}>
                  <span className={styles.currPrice} style={{ color: c.color }}>{(c.coinCost ?? 0) <= 0 ? "Free" : `${c.coinCost} T-Coins`}</span>
                  {isEnrolled ? (
                    <button className="btn-primary btn-sm" onClick={() => handleContinue(c.id)}>Continue</button>
                  ) : (
                    <button className="btn-outline btn-sm" disabled={enrolling === c.id} onClick={() => handleEnroll(c.id)}>
                      {enrolling === c.id ? "Enrolling..." : "Enroll"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
