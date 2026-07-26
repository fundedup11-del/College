"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { CheckCircle, XCircle, Clock, AlertTriangle, CalendarDays, Loader2, BookOpen } from "lucide-react";
import type { Afterschool, AfterschoolEvent, AfterschoolAttendance } from "@/lib/afterschool";
import Link from "next/link";

interface AttendanceRecord extends AfterschoolAttendance {
  event_title: string;
  event_date: string;
  school_name: string;
  school_slug: string;
  school_color: string;
}

export default function AttendanceLogPage() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [schools, setSchools] = useState<Afterschool[]>([]);
  const [summary, setSummary] = useState({ present: 0, absent: 0, late: 0, excused: 0 });

  useEffect(() => {
    async function loadAttendance() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch user's enrolled schools
      const { data: members } = await supabase.from("afterschool_members").select("afterschool_id").eq("student_id", user.id).eq("status", "approved");
      const schoolIds = (members || []).map((m: any) => m.afterschool_id);

      if (schoolIds.length > 0) {
        // Fetch schools
        const { data: schoolData } = await supabase.from("afterschools").select("*").in("id", schoolIds);
        const schoolMap = new Map((schoolData as Afterschool[] || []).map(s => [s.id, s]));
        setSchools(schoolData as Afterschool[] || []);

        // Fetch attendance logs
        const { data: attendanceData } = await supabase.from("afterschool_attendance").select("*").eq("student_id", user.id);
        
        // Fetch events associated with attendance
        const eventIds = [...new Set((attendanceData || []).map((a: any) => a.event_id).filter(Boolean))];
        let eventsMap = new Map();
        if (eventIds.length > 0) {
          const { data: eventsData } = await supabase.from("afterschool_events").select("*").in("id", eventIds);
          eventsMap = new Map((eventsData || []).map((e: any) => [e.id, e]));
        }

        const formatted: AttendanceRecord[] = (attendanceData as AfterschoolAttendance[] || []).map(a => {
          const evt = a.event_id ? eventsMap.get(a.event_id) : null;
          const school = schoolMap.get(a.afterschool_id);
          return {
            ...a,
            event_title: evt?.title || "Class Session",
            event_date: evt?.starts_at || a.marked_at,
            school_name: school?.name || "Unknown School",
            school_slug: school?.slug || "",
            school_color: school?.theme_color || "#4f46e5"
          };
        }).sort((a, b) => new Date(b.event_date).getTime() - new Date(a.event_date).getTime());

        setRecords(formatted);

        // Compute summary
        let p=0, a=0, l=0, e=0;
        formatted.forEach(r => {
          if(r.status === 'present') p++;
          else if(r.status === 'absent') a++;
          else if(r.status === 'late') l++;
          else if(r.status === 'excused') e++;
        });
        setSummary({ present: p, absent: a, late: l, excused: e });
      }
      setLoading(false);
    }
    loadAttendance();
  }, []);

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'present': return <span className="badge badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><CheckCircle size={14}/> Present</span>;
      case 'absent': return <span className="badge badge-red" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><XCircle size={14}/> Absent</span>;
      case 'late': return <span className="badge badge-orange" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Clock size={14}/> Late</span>;
      case 'excused': return <span className="badge badge-blue" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><AlertTriangle size={14}/> Excused</span>;
      default: return null;
    }
  };

  const total = summary.present + summary.absent + summary.late + summary.excused;
  const attendanceRate = total > 0 ? Math.round(((summary.present + summary.late) / total) * 100) : 0;

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "clamp(1.5rem, 4vw, 2.2rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem", letterSpacing: "-0.02em" }}>
            <CalendarDays size={26} color="var(--accent-electric)" style={{ filter: "drop-shadow(0 0 12px rgba(79,70,229,0.5))" }} /> Attendance Log
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.4rem", fontSize: "1rem" }}>Track your presence across all enrolled Afterschool programs.</p>
        </div>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "4rem", color: "var(--text-muted)" }}>
          <Loader2 className="animate-spin" size={32} />
        </div>
      ) : records.length === 0 ? (
        <div style={{ background: "linear-gradient(145deg, var(--primary-card), rgba(0,0,0,0.2))", border: "1px dashed var(--primary-border)", borderRadius: "16px", padding: "4rem 2rem", textAlign: "center", color: "var(--text-muted)", boxShadow: "inset 0 2px 10px rgba(0,0,0,0.1)" }}>
          <div style={{ width: 80, height: 80, borderRadius: "50%", background: "var(--primary-dark)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem", boxShadow: "0 8px 16px rgba(0,0,0,0.2)" }}>
            <CalendarDays size={36} style={{ color: "var(--text-muted)", opacity: 0.5 }} />
          </div>
          <p style={{ fontWeight: 800, color: "var(--text-main)", fontSize: "1.2rem", marginBottom: "0.4rem" }}>No Records Yet</p>
          <p style={{ fontSize: "0.95rem", marginBottom: "1.5rem" }}>Your instructors haven&apos;t taken attendance for you recently.</p>
          {schools.length === 0 && (
            <Link href="/afterschool" className="btn-primary" style={{ display: "inline-flex" }}>Find an Afterschool</Link>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
            <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "1.5rem", display: "flex", alignItems: "center", gap: "1rem" }}>
              <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "var(--accent-electric-dim)", color: "var(--accent-electric)", display: "flex", alignItems: "center", justifyContent: "center", border: "4px solid var(--primary-dark)" }}>
                <span style={{ fontWeight: 900, fontSize: "1.2rem" }}>{attendanceRate}%</span>
              </div>
              <div>
                <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Overall Rate</div>
                <div style={{ fontWeight: 800, color: "var(--text-main)" }}>Across {schools.length} Classes</div>
              </div>
            </div>
            <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "1.5rem", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}><CheckCircle size={14} style={{display:'inline', verticalAlign:'middle'}}/> Present</span>
                <span style={{ fontWeight: 800, color: "var(--accent-green)" }}>{summary.present}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}><XCircle size={14} style={{display:'inline', verticalAlign:'middle'}}/> Absent</span>
                <span style={{ fontWeight: 800, color: "var(--accent-red)" }}>{summary.absent}</span>
              </div>
            </div>
            <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "1.5rem", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}><Clock size={14} style={{display:'inline', verticalAlign:'middle'}}/> Late</span>
                <span style={{ fontWeight: 800, color: "var(--accent-orange)" }}>{summary.late}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}><AlertTriangle size={14} style={{display:'inline', verticalAlign:'middle'}}/> Excused</span>
                <span style={{ fontWeight: 800, color: "var(--accent-blue)" }}>{summary.excused}</span>
              </div>
            </div>
          </div>

          <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--primary-border)", background: "rgba(0,0,0,0.1)" }}>
                  <th style={{ padding: "1rem 1.5rem", color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Date</th>
                  <th style={{ padding: "1rem 1.5rem", color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>School & Event</th>
                  <th style={{ padding: "1rem 1.5rem", color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Status</th>
                  <th style={{ padding: "1rem 1.5rem", color: "var(--text-muted)", fontSize: "0.85rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={r.id} style={{ borderBottom: i < records.length - 1 ? "1px solid var(--primary-border)" : "none", transition: "background 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(255,255,255,0.02)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                    <td style={{ padding: "1.25rem 1.5rem", color: "var(--text-main)", fontSize: "0.95rem", whiteSpace: "nowrap" }}>
                      <div style={{ fontWeight: 700 }}>{new Date(r.event_date).toLocaleDateString()}</div>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{new Date(r.event_date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                    </td>
                    <td style={{ padding: "1.25rem 1.5rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: r.school_color }}></span>
                        <Link href={`/afterschool/${r.school_slug}`} style={{ fontWeight: 800, color: "var(--text-main)", textDecoration: "none" }}>{r.school_name}</Link>
                      </div>
                      <div style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>{r.event_title}</div>
                    </td>
                    <td style={{ padding: "1.25rem 1.5rem" }}>
                      {getStatusDisplay(r.status)}
                    </td>
                    <td style={{ padding: "1.25rem 1.5rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                      {r.notes || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
