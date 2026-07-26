"use client";

import React, { useState, useEffect } from "react";
import { Users, Search, Filter, Mail, Clock, Loader2, ChevronRight } from "lucide-react";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";

interface StudentRow {
  id: string;
  name: string;
  email: string;
  course: string;
  progress: number;
  status: string;
  lastActive: string;
}

export default function InstructorStudentsPage() {
  const { courses } = useCourses();
  const [searchTerm, setSearchTerm] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStudents() {
      setLoading(true);
      try {
        // Use service-role API to bypass RLS
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token || "";

        const res = await fetch("/api/admin/students", {
          headers: { Authorization: `Bearer ${token}` }
        });

        let rawStudents: any[] = [];

        if (res.ok) {
          const json = await res.json();
          rawStudents = json.students || [];
        } else {
          // Fallback: direct query
          let { data: studentsData } = await supabase
            .from("students")
            .select("id, email, full_name, first_name, last_name, enrolled_at, status");
          if (!studentsData || studentsData.length === 0) {
            const { data: profileData } = await supabase
              .from("profiles")
              .select("id, email, full_name, first_name, last_name, created_at, status");
            studentsData = (profileData || []).map((p: any) => ({ ...p, enrolled_at: p.created_at }));
          }
          rawStudents = studentsData || [];
        }

        if (rawStudents.length === 0) {
          setStudents([]);
          setLoading(false);
          return;
        }

        const rows: StudentRow[] = rawStudents.map((s: any) => {
          const name = s.full_name || `${s.first_name || ""} ${s.last_name || ""}`.trim() || s.email?.split("@")[0] || "Unknown";
          const progress = s.progress || 0;
          const lastAccessed = s.lastAccessed || null;

          // Match course from progress map if available
          const courseName = "Enrolled";

          let lastActive = "Never";
          if (lastAccessed) {
            const diff = Date.now() - new Date(lastAccessed).getTime();
            const mins = Math.floor(diff / 60000);
            if (mins < 60) lastActive = `${mins}m ago`;
            else if (mins < 1440) lastActive = `${Math.floor(mins / 60)}h ago`;
            else lastActive = `${Math.floor(mins / 1440)}d ago`;
          }

          let status = s.status || "Active";
          if (progress === 100) status = "Completed";
          else if (progress >= 70) status = "Excelling";

          return { id: s.id, name, email: s.email, course: courseName, progress, status, lastActive };
        });

        setStudents(rows);
      } catch (err) {
        console.error("Failed to fetch students:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchStudents();
  }, [courses]);

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.course.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch(status) {
      case "Active": return "var(--accent-green)";
      case "Excelling": return "var(--accent-electric)";
      case "At Risk": return "var(--accent-orange)";
      case "Inactive": return "var(--accent-red)";
      case "Completed": return "var(--accent-gold)";
      default: return "var(--text-secondary)";
    }
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {/* Header — wraps on mobile */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.25rem" }}>My Students</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "clamp(0.85rem, 2vw, 1rem)" }}>Track progress, engagement, and performance.</p>
        </div>
        {/* Search — full width on mobile */}
        <div style={{ display: "flex", gap: "0.75rem", width: "100%", maxWidth: "420px" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Search students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                background: "var(--primary-dark)", border: "1px solid var(--primary-border)",
                borderRadius: "8px", padding: "0.6rem 1rem 0.6rem 2.2rem", color: "var(--text-main)",
                outline: "none", width: "100%", fontSize: "0.9rem"
              }}
            />
          </div>
          <button className="btn-outline" type="button" aria-label="Filter students" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.6rem 1rem", flexShrink: 0 }}>
            <Filter size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}>
          <Loader2 className="animate-spin" size={36} />
        </div>
      ) : filteredStudents.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
          <Users size={48} style={{ margin: "0 auto 1rem", opacity: 0.4, display: "block" }} />
          <h3 style={{ color: "var(--text-main)", fontSize: "1.2rem", marginBottom: "0.5rem" }}>No students found</h3>
          <p>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <>
          {/* Desktop table — hidden on mobile */}
          <div className="students-table-wrap" style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "var(--primary-dark)", borderBottom: "1px solid var(--primary-border)" }}>
                    {["Student", "Course", "Progress", "Status", "Last Active", ""].map((h, i) => (
                      <th key={i} style={{ padding: "1rem 1.25rem", fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid var(--primary-border)", background: idx % 2 === 0 ? "transparent" : "var(--primary-dark)" }}>
                      <td style={{ padding: "1rem 1.25rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0 }}>
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: "var(--text-main)", fontSize: "0.9rem" }}>{student.name}</div>
                            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{student.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "1rem 1.25rem", color: "var(--text-main)", fontSize: "0.9rem" }}>{student.course}</td>
                      <td style={{ padding: "1rem 1.25rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                          <div className="progress-bar" style={{ width: "80px", height: "5px" }}>
                            <div className="progress-fill" style={{ width: `${student.progress}%` }}></div>
                          </div>
                          <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>{student.progress}%</span>
                        </div>
                      </td>
                      <td style={{ padding: "1rem 1.25rem" }}>
                        <span style={{ padding: "0.3rem 0.7rem", borderRadius: "20px", fontSize: "0.75rem", fontWeight: 600, background: `${getStatusColor(student.status)}20`, color: getStatusColor(student.status) }}>
                          {student.status}
                        </span>
                      </td>
                      <td style={{ padding: "1rem 1.25rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <Clock size={13} /> {student.lastActive}
                        </div>
                      </td>
                      <td style={{ padding: "1rem 1.25rem", textAlign: "right" }}>
                        <a href={`mailto:${student.email}`} style={{ textDecoration: "none", color: "var(--accent-electric)", fontSize: "0.8rem", fontWeight: 600 }}>
                          Message
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile card list — hidden on desktop */}
          <div className="students-cards-wrap" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            {filteredStudents.map((student, idx) => (
              <div key={idx} className="card" style={{ padding: "1.1rem", display: "flex", alignItems: "center", gap: "1rem", cursor: "pointer" }} onClick={() => window.location.href = `mailto:${student.email}`}>
                <div style={{ width: "42px", height: "42px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "1.1rem", flexShrink: 0 }}>
                  {student.name.charAt(0)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: "var(--text-main)", fontSize: "0.95rem", marginBottom: "0.1rem" }}>{student.name}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.4rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{student.course}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <div className="progress-bar" style={{ width: "60px", height: "4px" }}>
                        <div className="progress-fill" style={{ width: `${student.progress}%` }}></div>
                      </div>
                      <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-main)" }}>{student.progress}%</span>
                    </div>
                    <span style={{ padding: "0.2rem 0.55rem", borderRadius: "20px", fontSize: "0.7rem", fontWeight: 600, background: `${getStatusColor(student.status)}20`, color: getStatusColor(student.status) }}>
                      {student.status}
                    </span>
                  </div>
                </div>
                <ChevronRight size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
              </div>
            ))}
          </div>
        </>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @media (max-width: 768px) {
          .students-table-wrap { display: none !important; }
          .students-cards-wrap { display: flex !important; }
        }
        @media (min-width: 769px) {
          .students-table-wrap { display: block !important; }
          .students-cards-wrap { display: none !important; }
        }
      `}} />
    </div>
  );
}
