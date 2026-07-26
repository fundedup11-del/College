"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Users, BookOpen, DollarSign, ClipboardList, TrendingUp,
  ShieldCheck, BarChart3, GraduationCap, ArrowRight, Activity,
  CheckCircle, Clock, AlertCircle
} from "lucide-react";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalCourses: 0,
    pendingAssignments: 0,
    totalRevenue: "R 0",
    loading: true,
  });

  useEffect(() => {
    async function fetchStats() {
      try {
        const [studentsRes, coursesRes, pendingRes, paymentsRes] = await Promise.all([
          supabase.from("students").select("id", { count: "exact", head: true }),
          supabase.from("courses").select("id", { count: "exact", head: true }),
          supabase.from("submissions").select("id", { count: "exact", head: true }).eq("graded", false),
          supabase.from("payments").select("amount").eq("status", "completed")  // fixed: was 'successful'
        ]);
        
        // Fallback: if students table is inaccessible (RLS), count from profiles
        let studentCount = studentsRes.count || 0;
        if (studentCount === 0 && !studentsRes.error) {
          const { count: profileCount } = await supabase
            .from("profiles")
            .select("id", { count: "exact", head: true });
          studentCount = profileCount || 0;
        }
        
        let totalRev = 0;
        if (paymentsRes.data) {
          totalRev = paymentsRes.data.reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0);
        }
        
        setStats({
          totalStudents: studentCount,
          totalCourses: coursesRes.count || 0,
          pendingAssignments: pendingRes.count || 0,
          totalRevenue: `R ${totalRev.toLocaleString()}`,
          loading: false,
        });
      } catch {
        setStats(s => ({ ...s, loading: false }));
      }
    }
    fetchStats();
  }, []);

  const adminLinks = [
    {
      href: "/dashboard/admin/students",
      icon: <Users size={28} />,
      color: "var(--accent-electric)",
      title: "Student Management",
      desc: "View, search, and manage all enrolled students. Monitor progress and engagement.",
      badge: stats.totalStudents > 0 ? `${stats.totalStudents} students` : null,
    },
    {
      href: "/dashboard/admin/courses",
      icon: <BookOpen size={28} />,
      color: "var(--accent-purple)",
      title: "Course Management",
      desc: "Create, edit, and publish courses. Manage curriculum, modules, and content.",
      badge: null,
    },
    {
      href: "/dashboard/admin/payments",
      icon: <DollarSign size={28} />,
      color: "var(--accent-green)",
      title: "Payment Admin",
      desc: "Review transactions, approve payments, manage subscriptions and revenue.",
      badge: null,
    },
    {
      href: "/dashboard/admin/assignments",
      icon: <ClipboardList size={28} />,
      color: "var(--accent-orange)",
      title: "Assignment Review",
      desc: "Review and grade student submissions. Track pending work across all courses.",
      badge: stats.pendingAssignments > 0 ? `${stats.pendingAssignments} pending` : null,
    },
    {
      href: "/dashboard/admin/analytics",
      icon: <BarChart3 size={28} />,
      color: "var(--accent-gold)",
      title: "Analytics & Reports",
      desc: "Platform-wide analytics. Revenue trends, completion rates, and growth metrics.",
      badge: null,
    },
  ];

  const [recentActivity, setRecentActivity] = useState<Array<{ icon: any, color: string, text: string, time: string }>>([]);

  useEffect(() => {
    async function fetchActivity() {
      const { data: subs } = await supabase.from("submissions").select("*").order("created_at", { ascending: false }).limit(5);
      if (subs && subs.length > 0) {
        const acts = subs.map((s: any) => {
          const diff = Date.now() - new Date(s.created_at || new Date()).getTime();
          const mins = Math.max(1, Math.floor(diff / 60000));
          const timeStr = mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.floor(mins / 60)} hr ago` : `${Math.floor(mins / 1440)} days ago`;
          
          if (s.graded) {
            return { icon: <CheckCircle size={16} />, color: "var(--accent-green)", text: `Graded assignment for ${s.student || "Unknown"}`, time: timeStr };
          } else {
            return { icon: <AlertCircle size={16} />, color: "var(--accent-orange)", text: `New submission: ${s.student || "Unknown"} — ${s.assignment || "Task"}`, time: timeStr };
          }
        });
        setRecentActivity(acts);
      } else {
        setRecentActivity([]);
      }
    }
    fetchActivity();
  }, []);

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
          <ShieldCheck size={28} color="var(--accent-red)" />
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 800, color: "var(--text-main)" }}>
            Administration Panel
          </h1>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "clamp(0.85rem, 2vw, 1rem)" }}>
          Full platform control. Manage students, courses, payments, and analytics.
        </p>
      </div>

      {/* KPI Stats Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {[
          { label: "Total Students", value: stats.loading ? "..." : stats.totalStudents.toString(), icon: <Users size={20} />, color: "var(--accent-electric)" },
          { label: "Total Revenue", value: stats.totalRevenue, icon: <DollarSign size={20} />, color: "var(--accent-green)" },
          { label: "Pending Reviews", value: stats.loading ? "..." : stats.pendingAssignments.toString(), icon: <ClipboardList size={20} />, color: "var(--accent-orange)" },
          { label: "Total Courses", value: stats.loading ? "..." : stats.totalCourses.toString(), icon: <BookOpen size={20} />, color: "var(--accent-purple)" },
        ].map((stat, i) => (
          <div key={i} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem", padding: "1.25rem" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: "var(--primary-dark)", color: stat.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {stat.icon}
            </div>
            <div>
              <div style={{ fontSize: "clamp(1.2rem, 3vw, 1.6rem)", fontWeight: 800, color: "var(--text-main)" }}>{stat.value}</div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 500 }}>{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Admin Section Links */}
      <h2 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Activity size={18} color="var(--accent-electric)" /> Admin Sections
      </h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {adminLinks.map((link, i) => (
          <Link key={i} href={link.href} style={{ textDecoration: "none" }}>
            <div className="card" style={{ cursor: "pointer", transition: "all 0.2s", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem", height: "100%" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ width: "52px", height: "52px", borderRadius: "14px", background: `${link.color}18`, color: link.color, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${link.color}30` }}>
                  {link.icon}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {link.badge && (
                    <span style={{ background: `${link.color}20`, color: link.color, padding: "0.2rem 0.6rem", borderRadius: "20px", fontSize: "0.72rem", fontWeight: 700 }}>
                      {link.badge}
                    </span>
                  )}
                  <ArrowRight size={16} color="var(--text-muted)" />
                </div>
              </div>
              <div>
                <h3 style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.35rem" }}>{link.title}</h3>
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", lineHeight: 1.5 }}>{link.desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="card" style={{ padding: "1.5rem" }}>
        <h2 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Activity size={17} color="var(--accent-electric)" /> Recent Platform Activity
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          {recentActivity.length > 0 ? recentActivity.map((item, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.85rem", padding: "0.85rem 0", borderBottom: i < recentActivity.length - 1 ? "1px solid var(--primary-border)" : "none" }}>
              <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: `${item.color}18`, color: item.color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "0.05rem" }}>
                {item.icon}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: "0.88rem", color: "var(--text-main)", fontWeight: 500, lineHeight: 1.4, marginBottom: "0.15rem" }}>{item.text}</p>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{item.time}</span>
              </div>
            </div>
          )) : (
            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "1rem" }}>No recent activity to show.</div>
          )}
        </div>
      </div>
    </div>
  );
}
