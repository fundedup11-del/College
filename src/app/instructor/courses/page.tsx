"use client";

import React, { useState } from "react";
import { BookOpen, Star, Users, Edit, Trash2, Signal, Clock } from "lucide-react";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

export default function InstructorCoursesPage() {
  const { courses } = useCourses();
  const [toast, setToast] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  // Show all courses (instructor can see/manage all courses)
  const myCourses = courses;

  const handleDelete = async (courseId: string, courseTitle: string) => {
    if (!confirm(`Delete "${courseTitle}"? This is permanent and cannot be undone.`)) return;
    setDeletingId(courseId);
    const { error } = await supabase.from("courses").delete().eq("id", courseId);
    setDeletingId(null);
    if (error) {
      showToast(`Failed to delete: ${error.message}`);
    } else {
      showToast(`"${courseTitle}" deleted successfully.`);
      window.location.reload();
    }
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {toast && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 3000, fontWeight: 500, fontSize: "0.9rem", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>{toast}</div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <div>
          <h1 style={{ fontSize: "2rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.25rem" }}>My Courses</h1>
          <p style={{ color: "var(--text-secondary)" }}>Manage the curriculum and details for your published courses.</p>
        </div>
        <Link href="/dashboard/admin/courses" className="btn-primary" style={{ display: "flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}>
          <BookOpen size={18} /> Create New Course
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1.5rem" }}>
        {myCourses.map((course) => (
          <div key={course.id} className="card" style={{ display: "flex", flexDirection: "column", padding: "0", overflow: "hidden" }}>
            <div style={{ 
              height: "160px", 
              background: `url(${course.coverImage || "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=1200&auto=format&fit=crop"}) center/cover`, 
              position: "relative" 
            }}>
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(10, 15, 30, 0.9), transparent)" }} />
              <div style={{ position: "absolute", bottom: "1rem", left: "1rem", right: "1rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <span className="badge badge-blue" style={{ background: "rgba(30, 58, 138, 0.8)", backdropFilter: "blur(4px)" }}>{course.code}</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: "0.9rem", display: "flex", alignItems: "center", gap: "0.25rem", textShadow: "0 2px 4px rgba(0,0,0,0.5)" }}>
                  <Star size={14} color="var(--accent-gold)" /> {course.rating}
                </span>
              </div>
            </div>
            
            <div style={{ padding: "1.5rem", flex: 1, display: "flex", flexDirection: "column" }}>
              <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem", lineHeight: 1.3 }}>{course.title}</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1.5rem", flex: 1, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {course.subtitle}
              </p>
              
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--primary-border)", paddingTop: "1rem", marginBottom: "1.5rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <Users size={14} color="var(--accent-electric)" /> {course.enrolled?.toLocaleString() || 0}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <Signal size={14} color="var(--accent-green)" /> {course.levels?.length || 0} Levels
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <Clock size={14} color="var(--accent-orange)" /> {course.duration}
                </div>
              </div>
              
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <Link href={`/instructor/courses/builder/${course.id}`} className="btn-primary" style={{ flex: 1, justifyContent: "center", textAlign: "center", textDecoration: "none", fontSize: "0.9rem", padding: "0.6rem", background: "var(--accent-electric)", color: "#fff" }}>
                  <Edit size={16} style={{ marginRight: "0.35rem" }} /> Course Builder
                </Link>
                <button className="btn-outline" style={{ padding: "0.6rem 0.8rem", color: "var(--accent-red)", borderColor: "var(--accent-red)", opacity: deletingId === course.id ? 0.5 : 1 }} title="Delete Course" disabled={deletingId === course.id} onClick={() => handleDelete(course.id, course.title)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
