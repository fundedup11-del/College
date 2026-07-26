"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";
import { TrendingUp, Award, Clock, Target, Flame, CheckCircle, BookOpen, BarChart2, Star, Zap, Calendar, ArrowRight, Compass } from "lucide-react";

export default function ProgressPage() {
  const { courses } = useCourses();

  let totalModules = 0;
  let completedModules = 0;
  let totalLessons = 0;
  let completedLessons = 0;
  let earnedCerts = 0;
  let passedExams = 0;

  courses.forEach((c) => {
    c.levels?.forEach((l) => {
      if (l.certification?.issued) earnedCerts++;
      l.exams?.forEach((e) => { if (e.status === "passed") passedExams++; });
      l.modules?.forEach((m) => {
        totalModules++;
        const allDone = m.lessons?.length > 0 && m.lessons.every((ls) => ls.done);
        if (allDone) completedModules++;
        m.lessons?.forEach((ls) => {
          totalLessons++;
          if (ls.done) completedLessons++;
        });
      });
    });
  });

  const overallPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  // Real achievements (server-awarded with T-Coin payouts).
  const ACH = [
    { key: "first_lesson", title: "First Steps", desc: "Complete your first lesson", icon: <BookOpen size={20} />, color: "var(--accent-electric)", coins: 20 },
    { key: "explorer_3", title: "Explorer", desc: "Enroll in 3 courses", icon: <Compass size={20} />, color: "var(--accent-purple)", coins: 30 },
    { key: "quiz_ace", title: "Quiz Ace", desc: "Score 100% on a quiz", icon: <Target size={20} />, color: "var(--accent-orange)", coins: 30 },
    { key: "first_course", title: "Graduate", desc: "Earn your first certificate", icon: <Award size={20} />, color: "var(--accent-gold)", coins: 50 },
    { key: "streak_7", title: "On Fire", desc: "Reach a 7-day login streak", icon: <Flame size={20} />, color: "var(--accent-red)", coins: 50 },
    { key: "scholar_5", title: "Scholar", desc: "Earn 5 certificates", icon: <Star size={20} />, color: "var(--accent-gold)", coins: 150 },
  ];
  const [earned, setEarned] = useState<string[]>([]);
  const [achToast, setAchToast] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      try {
        const res = await fetch("/api/coins/evaluate-achievements", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setEarned(data.earned || []);
          if (data.newlyAwarded?.length) {
            const total = data.newlyAwarded.reduce((n: number, a: any) => n + a.coins, 0);
            setAchToast(`🏆 ${data.newlyAwarded.length} achievement${data.newlyAwarded.length > 1 ? "s" : ""} unlocked · +${total} T-Coins!`);
            setTimeout(() => setAchToast(null), 5000);
          }
        }
      } catch { /* non-blocking */ }
    })();
  }, []);

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "2rem" }}>
      {achToast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 700, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "360px" }}>{achToast}</div>}
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <TrendingUp size={28} color="var(--accent-electric)" /> My Progress
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>Track your learning journey, achievements, and performance analytics.</p>
        </div>
        <Link href="/dashboard/learn" className="btn-primary" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>Continue Learning <ArrowRight size={16} /></Link>
      </div>

      {/* Top Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {[
          { icon: <BookOpen size={22} />, label: "Lessons Done", value: `${completedLessons}/${totalLessons}`, color: "var(--accent-electric)", bg: "var(--accent-electric-dim)" },
          { icon: <CheckCircle size={22} />, label: "Modules Completed", value: `${completedModules}/${totalModules}`, color: "var(--accent-green)", bg: "rgba(16,185,129,0.1)" },
          { icon: <Award size={22} />, label: "Certificates Earned", value: earnedCerts.toString(), color: "var(--accent-gold)", bg: "rgba(232,184,75,0.1)" },
          { icon: <Target size={22} />, label: "Exams Passed", value: passedExams.toString(), color: "var(--accent-purple)", bg: "var(--accent-purple-dim)" },
          { icon: <Clock size={22} />, label: "Study Hours", value: `${Math.round(completedLessons * 1.5)}h`, color: "var(--accent-orange)", bg: "var(--accent-gold-dim)" },
          { icon: <Flame size={22} />, label: "Day Streak", value: completedModules.toString(), color: "var(--accent-red)", bg: "var(--accent-red-dim)" },
        ].map((s, i) => (
          <div key={i} style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "1.25rem", border: "1px solid var(--primary-border)", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <div style={{ width: "42px", height: "42px", borderRadius: "10px", background: s.bg, color: s.color, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.icon}</div>
            <div style={{ fontSize: "clamp(1.2rem, 3vw, 1.6rem)", fontWeight: 900, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem", marginBottom: "1.5rem" }}>
        {/* Overall Progress */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <BarChart2 size={20} color="var(--accent-electric)" /> Overall Completion
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {courses.map((c, i) => {
              const tl = c.levels?.reduce((s, l) => s + (l.modules?.reduce((ms, m) => ms + (m.lessons?.length || 0), 0) || 0), 0) || 0;
              const cl = c.levels?.reduce((s, l) => s + (l.modules?.reduce((ms, m) => ms + (m.lessons?.filter((ls) => ls.done).length || 0), 0) || 0), 0) || 0;
              const pct = tl > 0 ? Math.round((cl / tl) * 100) : 0;
              return (
                <div key={c.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.4rem", fontSize: "0.88rem" }}>
                    <span style={{ color: "var(--text-main)", fontWeight: 600 }}>{c.title}</span>
                    <span style={{ color: c.color || "var(--accent-electric)" }}>{pct}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${c.color || "var(--accent-electric)"}, ${c.color || "var(--accent-electric)"}99)` }} />
                  </div>
                </div>
              );
            })}
          </div>
          {/* Circle indicator */}
          <div style={{ display: "flex", justifyContent: "center", marginTop: "2rem" }}>
            <div style={{ position: "relative", width: "120px", height: "120px" }}>
              <svg viewBox="0 0 120 120" style={{ transform: "rotate(-90deg)", width: "120px", height: "120px" }}>
                <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(0,0,0,0.05)" strokeWidth="10" />
                <circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent-electric)" strokeWidth="10" strokeDasharray={`${(overallPct / 100) * 314} 314`} strokeLinecap="round" />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontSize: "1.5rem", fontWeight: 900, color: "var(--accent-electric)" }}>{overallPct}%</div>
                <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Overall</div>
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Activity */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Calendar size={20} color="var(--accent-electric)" /> Weekly Study Activity
          </h2>
          <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)" }}>
            <BarChart2 size={40} style={{ opacity: 0.3, margin: "0 auto 1rem", display: "block" }} />
            <p style={{ fontWeight: 600, color: "var(--text-main)", marginBottom: "0.5rem" }}>Activity tracking coming soon</p>
            <p style={{ fontSize: "0.85rem" }}>Your daily study hours will appear here as you complete lessons.</p>
          </div>
          <div style={{ marginTop: "1rem", padding: "1rem", background: "var(--accent-electric-dim)", borderRadius: "10px", border: "1px solid var(--accent-electric-dim)" }}>
            <div style={{ fontSize: "0.85rem", color: "var(--text-main)", fontWeight: 700 }}>This Week: <span style={{ color: "var(--accent-electric)" }}>{completedLessons} lessons completed</span></div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>Keep learning to unlock weekly activity stats!</div>
          </div>
        </div>
      </div>

      {/* Course-level breakdown */}
      <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <BookOpen size={20} color="var(--accent-electric)" /> Level-by-Level Breakdown
        </h2>
        {courses.map((c) => (
          <div key={c.id} style={{ marginBottom: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
              <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: `${c.color || "var(--accent-electric)"}20`, color: c.color || "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>T</div>
              <div style={{ fontWeight: 700, color: "var(--text-main)" }}>{c.title}</div>
              <span className="badge badge-blue">{c.code}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "0.75rem" }}>
              {c.levels?.map((l) => {
                const tl = l.modules?.reduce((s, m) => s + (m.lessons?.length || 0), 0) || 0;
                const cl = l.modules?.reduce((s, m) => s + (m.lessons?.filter((ls) => ls.done).length || 0), 0) || 0;
                const pct = tl > 0 ? Math.round((cl / tl) * 100) : 0;
                return (
                  <div key={l.id} style={{ background: "rgba(0,0,0,0.02)", borderRadius: "12px", padding: "1rem", border: "1px solid var(--primary-border)" }}>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.35rem" }}>{l.name}</div>
                    <div style={{ fontSize: "1.2rem", fontWeight: 900, color: pct === 100 ? "var(--accent-green)" : "var(--accent-electric)", marginBottom: "0.35rem" }}>{pct}%</div>
                    <div className="progress-bar" style={{ height: "4px" }}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.35rem" }}>{cl}/{tl} lessons</div>
                    {l.certification && (
                      <div style={{ marginTop: "0.5rem", fontSize: "0.7rem", color: l.certification.issued ? "var(--accent-green)" : "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        <Award size={10} /> {l.certification.issued ? "Certificate Earned" : "Cert: Locked"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Achievements */}
      <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
        <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Star size={20} color="var(--accent-gold)" /> Achievements & Badges
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
          {ACH.map((a) => {
            const isEarned = earned.includes(a.key);
            return (
              <div key={a.key} style={{ background: isEarned ? "rgba(0,0,0,0.03)" : "rgba(0,0,0,0.01)", borderRadius: "14px", padding: "1.25rem", border: `1px solid ${isEarned ? `${a.color}30` : "rgba(0,0,0,0.04)"}`, opacity: isEarned ? 1 : 0.5, transition: "all 0.2s" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ width: "48px", height: "48px", borderRadius: "12px", background: isEarned ? `${a.color}20` : "rgba(0,0,0,0.04)", color: isEarned ? a.color : "#9ca3af", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "0.75rem" }}>{a.icon}</div>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.72rem", fontWeight: 800, color: "var(--accent-gold)" }}>
                    +{a.coins} <span style={{ width: 14, height: 14, borderRadius: "50%", background: "radial-gradient(circle at 30% 30%, #ffe27a, #f0b429)", color: "#5b3d04", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 900 }}>T</span>
                  </span>
                </div>
                <div style={{ fontWeight: 700, color: isEarned ? "var(--text-main)" : "#6b7280", fontSize: "0.9rem", marginBottom: "0.25rem" }}>{a.title}</div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{a.desc}</div>
                {isEarned && <div style={{ marginTop: "0.5rem", fontSize: "0.7rem", color: a.color, fontWeight: 700 }}>EARNED ✓</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
