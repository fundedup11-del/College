"use client";

import React, { useState, useEffect } from "react";
import { useCourses } from "@/context/CourseContext";
import {
  BarChart2, TrendingUp, Users, DollarSign, BookOpen, Award, ArrowUp,
  ArrowDown, Search, Download, Eye,
  Crown, Package, ClipboardList, Star, Activity, Globe, Zap, Loader2
} from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AdminAnalyticsPage() {
  const { courses } = useCourses();
  const [dateRange, setDateRange] = useState<"7d" | "30d" | "90d" | "1y">("30d");
  const [toast, setToast] = useState<string | null>(null);
  const [courseSearch, setCourseSearch] = useState("");
  
  // Live Data State
  const [loading, setLoading] = useState(true);
  const [dbStats, setDbStats] = useState({
    totalStudents: 0,
    totalRevenue: 0,
    activeEnrollments: 0,
    certsIssued: 0
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<{month: string, value: number}[]>([]);
  const [studentDistribution, setStudentDistribution] = useState<{country: string, count: number, pct: number, flag: string}[]>([]);
  const [completionRate, setCompletionRate] = useState("0%");
  const [certsByCourse, setCertsByCourse] = useState<Record<string, number>>({});
  const [revenueByCourse, setRevenueByCourse] = useState<Record<string, number>>({});

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        // 1. Total Students — try students table first, fallback to profiles
        let { count: studentCount } = await supabase
          .from("students")
          .select("*", { count: 'exact', head: true });
        if (!studentCount) {
          const { count: profileCount } = await supabase
            .from("profiles")
            .select("*", { count: 'exact', head: true });
          studentCount = profileCount || 0;
        }

        // 2. Active Enrollments
        const { count: enrollCount } = await supabase
          .from("enrollments")
          .select("*", { count: 'exact', head: true })
          .eq('status', 'active');
          
        // 3. Certificates Issued — count the actual certificates table (authoritative),
        // not passed quizzes.
        const { count: certCount } = await supabase
          .from("certificates")
          .select("*", { count: 'exact', head: true });

        // 3a. Certificates issued per course (for the course performance table)
        const { data: certRows } = await supabase
          .from("certificates")
          .select("course_id");
        const certByCourse: Record<string, number> = {};
        (certRows || []).forEach((r: any) => {
          const cid = r.course_id || "";
          certByCourse[cid] = (certByCourse[cid] || 0) + 1;
        });
        setCertsByCourse(certByCourse);

        // 3b. Avg Completion Rate
        const { data: progressData } = await supabase
          .from("user_progress")
          .select("overall_percentage");
        if (progressData && progressData.length > 0) {
          const sum = progressData.reduce((acc: number, curr: any) => acc + (curr.overall_percentage || 0), 0);
          setCompletionRate(`${Math.round(sum / progressData.length)}%`);
        } else {
          setCompletionRate("0%");
        }

        // 3c. Student Distribution — try students.location, fallback to profiles.location
        let locationRows: {location: string}[] = [];
        const { data: studentsLoc } = await supabase.from("students").select("location");
        if (studentsLoc && studentsLoc.length > 0) {
          locationRows = studentsLoc;
        } else {
          const { data: profilesLoc } = await supabase.from("profiles").select("location");
          locationRows = profilesLoc || [];
        }

        if (locationRows.length > 0) {
          const locMap: Record<string, number> = {};
          let totalLoc = 0;
          locationRows.forEach((p: any) => {
            const loc = p.location || "Unknown";
            locMap[loc] = (locMap[loc] || 0) + 1;
            totalLoc++;
          });
          const sortedLocs = Object.entries(locMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([country, count]) => ({
              country,
              count,
              pct: Math.round((count / totalLoc) * 100),
              flag: country.toLowerCase().includes("south africa") ? "🇿🇦" :
                    country.toLowerCase().includes("nigeria") ? "🇳🇬" :
                    country.toLowerCase().includes("kenya") ? "🇰🇪" :
                    country.toLowerCase().includes("india") ? "🇮🇳" :
                    country.toLowerCase().includes("united kingdom") || country.toLowerCase().includes("uk") ? "🇬🇧" :
                    country.toLowerCase().includes("unknown") ? "👤" : "🌍"
            }));
          setStudentDistribution(sortedLocs);
        }

        // 4. Payments — amounts stored as whole rands (not cents)
        const { data: payments } = await supabase
          .from("payments")
          .select("amount, created_at, course_id")
          .eq("status", "completed");
          
        let totalRev = 0;
        const revMap: Record<string, number> = {};
        const revByCourse: Record<string, number> = {};
        
        if (payments) {
          payments.forEach((p: any) => {
            const amt = Number(p.amount) || 0;
            totalRev += amt;
            const d = new Date(p.created_at);
            const month = d.toLocaleString('default', { month: 'short' });
            revMap[month] = (revMap[month] || 0) + amt;
            if (p.course_id) revByCourse[p.course_id] = (revByCourse[p.course_id] || 0) + amt;
          });
        }
        setRevenueByCourse(revByCourse);
        
        // Build revenue chart data (last 6 months)
        const chartData = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date();
          d.setMonth(d.getMonth() - i);
          const m = d.toLocaleString('default', { month: 'short' });
          chartData.push({ month: m, value: revMap[m] || 0 });
        }
        setRevenueData(chartData);

        setDbStats({
          totalStudents: studentCount || 0,
          totalRevenue: totalRev,
          activeEnrollments: enrollCount || 0,
          certsIssued: certCount || 0
        });
        
        // 5. Recent Activity
        const { data: recentSubs } = await supabase
          .from("submissions")
          .select("student, assignment, created_at")
          .order("created_at", { ascending: false })
          .limit(4);

        const { data: recentPayments } = await supabase
          .from("payments")
          .select("metadata, created_at, amount")
          .eq("status", "completed")
          .order("created_at", { ascending: false })
          .limit(3);

        const activityItems: any[] = [];
        recentSubs?.forEach((s: any) => activityItems.push({
          event: `${s.student || 'Student'} submitted "${s.assignment || 'Assignment'}"`,
          time: new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          type: 'enroll'
        }));
        recentPayments?.forEach((p: any) => activityItems.push({
          event: `Payment of R${Number(p.amount || 0).toLocaleString()} received from ${p.metadata?.name || 'Student'}`,
          time: new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
          type: 'payment'
        }));

        if (activityItems.length > 0) {
          activityItems.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
          setRecentActivity(activityItems.slice(0, 6));
        } else {
          setRecentActivity([{ event: "Platform successfully deployed", time: "Just now", type: "cert" }]);
        }

      } catch (err) {
        console.error("Analytics fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    
    fetchAnalytics();
  }, []);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const handleExportCSV = () => {
    const rows = [
      ["Course", "Code", "Students", "Levels", "Rating"],
      ...courses.map(c => [c.title, c.code, c.enrolled || 0, c.levels?.length || 0, c.rating || 5.0])
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "course_analytics.csv"; a.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported successfully!");
  };

  const totalLevels = courses.reduce((s, c) => s + (c.levels?.length || 0), 0);
  const totalModules = courses.reduce((s, c) => s + (c.levels?.reduce((ls, l) => ls + (l.modules?.length || 0), 0) || 0), 0);

  const maxRev = revenueData.length > 0 ? Math.max(...revenueData.map((d) => d.value), 100) : 100;

  const [topStudents, setTopStudents] = useState<{name: string, email: string, score: number, country: string}[]>([]);

  useEffect(() => {
    // Fetch top students by quiz score average
    supabase.from("quiz_results").select("student_id, score")
      .eq("passed", true)
      .then(({ data: qr }: { data: any }) => {
        if (!qr || qr.length === 0) return;
        // Aggregate scores per student
        const scoreMap: Record<string, {total: number, count: number}> = {};
        qr.forEach((r: any) => {
          if (!scoreMap[r.student_id]) scoreMap[r.student_id] = { total: 0, count: 0 };
          scoreMap[r.student_id].total += r.score || 0;
          scoreMap[r.student_id].count += 1;
        });
        const sorted = Object.entries(scoreMap)
          .map(([id, v]) => ({ id, avg: Math.round(v.total / v.count) }))
          .sort((a, b) => b.avg - a.avg)
          .slice(0, 5);
        // Fetch names
        const ids = sorted.map(s => s.id);
        supabase.from("students").select("id, full_name, email").in("id", ids).then(({ data: studs }: { data: any }) => {
          if (!studs) return;
          const result = sorted.map(s => {
            const st = studs.find((st: any) => st.id === s.id);
            return { name: st?.full_name || st?.email?.split("@")[0] || "Student", email: st?.email || "", score: s.avg, country: "🌍" };
          });
          setTopStudents(result);
        });
      });
  }, []);

  const kpis = [
    { label: "Total Revenue", value: `R${dbStats.totalRevenue.toLocaleString()}`, change: "Live", up: true, icon: <DollarSign size={22} />, color: "var(--accent-green)", bg: "rgba(16,185,129,0.1)" },
    { label: "Registered Students", value: dbStats.totalStudents.toLocaleString(), change: "Live", up: true, icon: <Users size={22} />, color: "var(--accent-electric)", bg: "var(--accent-electric-dim)" },
    { label: "Courses Published", value: courses.length.toString(), change: "Live", up: true, icon: <BookOpen size={22} />, color: "var(--accent-gold)", bg: "rgba(232,184,75,0.1)" },
    { label: "Certificates Earned", value: dbStats.certsIssued.toLocaleString(), change: "Live", up: true, icon: <Award size={22} />, color: "var(--accent-purple)", bg: "var(--accent-purple-dim)" },
    { label: "Avg. Completion Rate", value: completionRate, change: "Live", up: true, icon: <BarChart2 size={22} />, color: "var(--accent-orange)", bg: "var(--accent-gold-dim)" },
    { label: "Platform Content", value: `${totalModules} modules`, change: "Live", up: true, icon: <Package size={22} />, color: "var(--accent-red)", bg: "var(--accent-red-dim)" },
  ];

  const adminNav = [
    { href: "/dashboard/admin/courses", label: "Course Manager", icon: <BookOpen size={18} />, count: courses.length },
    { href: "/dashboard/admin/students", label: "Students", icon: <Users size={18} />, count: dbStats.totalStudents || null },
    { href: "/dashboard/admin/payments", label: "Payments", icon: <DollarSign size={18} />, count: null },
    { href: "/dashboard/admin/assignments", label: "Assignments", icon: <ClipboardList size={18} />, count: null },
    { href: "/dashboard/admin/support", label: "Support", icon: <ClipboardList size={18} />, count: null },
  ];

  return (
    <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "2rem" }}>
      {toast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "340px" }}>{toast}</div>}

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh", color: "var(--text-muted)", flexDirection: "column", gap: "1rem" }}>
          <Loader2 className="animate-spin" size={32} />
          <p>Loading live database metrics...</p>
        </div>
      ) : (
        <>
      {/* Admin Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Crown size={28} color="var(--accent-gold)" /> Admin Dashboard
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.25rem", fontSize: "0.9rem" }}>Tomorrow Skills · Enterprise Control Center</p>
        </div>
        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
          {(["7d", "30d", "90d", "1y"] as const).map((r) => (
            <button key={r} onClick={() => setDateRange(r)}
              style={{ padding: "0.4rem 0.9rem", borderRadius: "8px", border: "1px solid", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer", transition: "all 0.2s",
                background: dateRange === r ? "var(--accent-electric)" : "transparent",
                color: dateRange === r ? "#000" : "var(--text-muted)",
                borderColor: dateRange === r ? "var(--accent-electric)" : "rgba(0,0,0,0.15)",
              }}
            >{r}</button>
          ))}
          <button className="btn-primary btn-sm" onClick={handleExportCSV} style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}><Download size={14} /> Export CSV</button>
        </div>
      </div>

      {/* Quick Admin Nav */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.75rem", marginBottom: "2rem" }}>
        {adminNav.map((n, i) => (
          <a key={i} href={n.href} style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            background: "var(--primary-card)", borderRadius: "14px", padding: "1rem 1.25rem",
            border: "1px solid var(--primary-border)", textDecoration: "none",
            transition: "all 0.2s", color: "var(--text-main)",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ color: "var(--accent-electric)" }}>{n.icon}</span>
              <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{n.label}</span>
            </div>
            {n.count !== null && <span className="badge badge-blue">{n.count}</span>}
          </a>
        ))}
      </div>

      {/* KPI Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {kpis.map((k, i) => (
          <div key={i} style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "1.5rem", border: "1px solid var(--primary-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
              <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: k.bg, color: k.color, display: "flex", alignItems: "center", justifyContent: "center" }}>{k.icon}</div>
              <span style={{ display: "flex", alignItems: "center", gap: "0.25rem", fontSize: "0.78rem", fontWeight: 700, color: k.up ? "var(--accent-green)" : "#ef4444" }}>
                {k.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{k.change}
              </span>
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 900, color: k.color, marginBottom: "0.25rem" }}>{k.value}</div>
            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{k.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1.5rem", marginBottom: "1.5rem" }}>
        {/* Revenue Chart */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
            <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <TrendingUp size={20} color="var(--accent-green)" /> Revenue Overview
            </h2>
            <span style={{ fontSize: "2rem", fontWeight: 900, color: "var(--accent-green)" }}>R{dbStats.totalRevenue.toLocaleString()}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "0.75rem", height: "160px" }}>
            {revenueData.map((d, i) => {
              const pct = (d.value / maxRev) * 100;
              const isLast = i === revenueData.length - 1;
              return (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem", height: "100%" }}>
                  <div style={{ fontSize: "0.65rem", color: "var(--text-muted)" }}>R{(d.value / 1000).toFixed(0)}k</div>
                  <div style={{ width: "100%", flex: 1, display: "flex", alignItems: "flex-end" }}>
                    <div style={{
                      width: "100%", height: `${pct}%`, borderRadius: "6px 6px 0 0",
                      background: isLast ? "linear-gradient(180deg, var(--accent-electric), #00c8ff90)" : "var(--accent-electric-dim)",
                      border: isLast ? "1px solid var(--accent-electric)" : "none",
                      transition: "height 1s",
                    }} />
                  </div>
                  <div style={{ fontSize: "0.7rem", color: isLast ? "var(--accent-electric)" : "var(--text-muted)", fontWeight: isLast ? 700 : 400 }}>{d.month}</div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: "1.5rem", display: "flex", gap: "2rem", fontSize: "0.85rem", color: "var(--text-muted)", borderTop: "1px solid rgba(0,0,0,0.05)", paddingTop: "1rem" }}>
            <span>Total Revenue: <strong style={{ color: "var(--text-main)" }}>R{dbStats.totalRevenue.toLocaleString()}</strong></span>
            <span>Active Students: <strong style={{ color: "var(--text-main)" }}>{dbStats.totalStudents}</strong></span>
          </div>
        </div>

        {/* Student Distribution */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Globe size={20} color="var(--accent-electric)" /> Student Distribution
          </h2>
          {studentDistribution.length > 0 ? studentDistribution.map((c, i) => (
            <div key={i} style={{ marginBottom: "0.85rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.25rem" }}>
                <span style={{ color: "var(--text-main)" }}>{c.flag} {c.country}</span>
                <span style={{ color: "var(--text-muted)" }}>{c.count.toLocaleString()} · {c.pct}%</span>
              </div>
              <div style={{ height: "6px", background: "rgba(0,0,0,0.05)", borderRadius: "3px" }}>
                <div style={{ height: "100%", width: `${c.pct}%`, background: "var(--accent-electric)", borderRadius: "3px", opacity: 0.8 - (i * 0.1) }} />
              </div>
            </div>
          )) : (
            <div style={{ color: "var(--text-muted)", fontSize: "0.85rem", fontStyle: "italic" }}>Not enough location data yet.</div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem", marginBottom: "1.5rem" }}>
        {/* Top Performers */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Star size={18} color="var(--accent-gold)" /> Top Performing Students
            </h2>
            <a href="/dashboard/admin/students" style={{ fontSize: "0.8rem", color: "var(--accent-electric)", textDecoration: "none" }}>View All →</a>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {topStudents.map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: "1rem", padding: "0.75rem", background: "rgba(0,0,0,0.02)", borderRadius: "10px" }}>
                <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: i === 0 ? "var(--accent-gold)" : i === 1 ? "var(--primary-dark)" : "rgba(0,0,0,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", fontWeight: 900, color: i === 0 ? "#000" : "var(--text-main)", flexShrink: 0 }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--text-main)" }}>{s.country} {s.name}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{s.email}</div>
                </div>
                <div style={{ fontWeight: 900, color: s.score >= 90 ? "var(--accent-green)" : s.score >= 80 ? "var(--accent-gold)" : "var(--text-main)", fontSize: "0.9rem" }}>{s.score}%</div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Activity size={18} color="var(--accent-electric)" /> Recent Activity
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {recentActivity.map((a, i) => {
              const colors: Record<string, string> = { enroll: "var(--accent-electric)", payment: "var(--accent-green)", cert: "var(--accent-gold)", assignment: "var(--accent-purple)", exam: "var(--accent-orange)", support: "var(--accent-red)" };
              return (
                <div key={i} style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: colors[a.type] || "var(--text-muted)", marginTop: "5px", flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: "0.83rem", color: "var(--text-main)", lineHeight: 1.4 }}>{a.event}</div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>{a.time}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Course Performance Table */}
      <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "2rem", border: "1px solid var(--primary-border)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Zap size={18} color="var(--accent-electric)" /> Course Performance Analytics
          </h2>
          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: "0.75rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
            <input value={courseSearch} onChange={e => setCourseSearch(e.target.value)} placeholder="Search courses..." style={{ paddingLeft: "2.25rem", padding: "0.5rem 1rem 0.5rem 2.25rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", fontSize: "0.83rem", outline: "none" }} />
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
                {["Course", "Students", "Completion Rate", "Avg Score", "Revenue", "Certificates", "Actions"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600, fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {courses.filter(c => !courseSearch || c.title.toLowerCase().includes(courseSearch.toLowerCase())).map((c, i) => (
                <tr key={c.id} style={{ borderBottom: "1px solid rgba(0,0,0,0.04)", transition: "background 0.2s" }}>
                  <td style={{ padding: "1rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: `${c.color || "var(--accent-electric)"}20`, color: c.color || "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "0.7rem" }}>T</div>
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--text-main)" }}>{c.title}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{c.code} · {c.levels?.length || 0} levels</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "1rem", color: "var(--text-main)" }}>{(c.enrolled || 0).toLocaleString()}</td>
                  <td style={{ padding: "1rem" }}>
                    {(() => {
                      let tl = 0; let dl = 0;
                      c.levels?.forEach(l => l.modules?.forEach(m => m.lessons?.forEach(ls => { tl++; if (ls.done) dl++; })));
                      const pct = tl > 0 ? Math.round((dl / tl) * 100) : 0;
                      return (
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <div style={{ width: "60px", height: "6px", background: "rgba(0,0,0,0.05)", borderRadius: "3px" }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent-electric)", borderRadius: "3px" }} />
                          </div>
                          <span style={{ color: "var(--text-main)" }}>{pct}%</span>
                        </div>
                      );
                    })()}
                  </td>
                  <td style={{ padding: "1rem", color: "var(--accent-gold)", fontWeight: 700 }}>{c.rating || 'N/A'}/5</td>
                  <td style={{ padding: "1rem", color: "var(--accent-green)", fontWeight: 700 }}>R{(revenueByCourse[c.id] || 0).toLocaleString()}</td>
                  <td style={{ padding: "1rem", color: "var(--text-main)" }}>{certsByCourse[c.id] || 0}</td>
                  <td style={{ padding: "1rem" }}>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <a href="/dashboard/admin/courses" className="btn-ghost btn-sm" title="Manage course" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}><Eye size={14} /></a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      </>
      )}
    </div>
  );
}
