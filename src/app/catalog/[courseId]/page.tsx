/**
 * Course landing page (server component).
 *
 * Shows syllabus, outcomes, instructor, rating/enrollment, and preview lessons, with an
 * enroll CTA. Requirements: 1.4, 1.5, 1.6, 1.7
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star, Users, Clock, PlayCircle, Lock, CheckCircle2 } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { getCourseLanding } from "@/lib/catalog";
import EnrollButton from "./EnrollButton";
import CourseReviews from "@/components/CourseReviews";

export const dynamic = "force-dynamic";

function isFreePrice(p: string | null): boolean {
  return !p || /free|^r?0|^\$?0/i.test(p.trim());
}

export default async function CourseLandingPage({
  params,
}: {
  params: { courseId: string };
}) {
  const supabase = await createServerSupabase();
  const landing = await getCourseLanding(supabase, params.courseId);
  if (!landing) notFound();

  const { course, outcomes, levels } = landing;
  const coinCost = Number((course as { coin_cost?: number }).coin_cost) || 0;
  const free = coinCost <= 0;

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy-800)" }}>
      {/* Hero */}
      <div style={{ background: "var(--navy-900)", borderBottom: "1px solid var(--primary-border)", padding: "2.5rem 1.5rem" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto", display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: "2rem", alignItems: "start" }}>
          <div>
            <Link href="/catalog" style={{ color: "var(--text-muted)", fontSize: "0.85rem", textDecoration: "none" }}>← Back to catalog</Link>
            {course.category && <div style={{ marginTop: "0.75rem" }}><span className="badge badge-blue">{course.category}</span></div>}
            <h1 style={{ fontSize: "clamp(1.6rem, 4vw, 2.4rem)", fontWeight: 900, color: "var(--text-main)", marginTop: "0.5rem" }}>{course.title}</h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "1.05rem", marginTop: "0.5rem" }}>{course.subtitle}</p>
            <div style={{ display: "flex", gap: "1.25rem", marginTop: "1rem", color: "var(--text-muted)", fontSize: "0.9rem", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "var(--accent-gold)" }}><Star size={15} /> {(course.rating ?? 0).toFixed(1)}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Users size={15} /> {(course.enrolled ?? 0).toLocaleString()} enrolled</span>
              {course.duration && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Clock size={15} /> {course.duration}</span>}
            </div>
            {course.instructor && (
              <p style={{ color: "var(--text-muted)", marginTop: "0.75rem", fontSize: "0.9rem" }}>Taught by <strong style={{ color: "var(--text-main)" }}>{course.instructor}</strong></p>
            )}
          </div>

          {/* Enroll card */}
          <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", overflow: "hidden", position: "sticky", top: "1rem" }}>
            <div style={{ height: "150px", background: course.cover_image ? `center/cover no-repeat url(${course.cover_image})` : "linear-gradient(135deg, var(--accent-electric), #7c3aed)" }} />
            <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <div style={{ fontSize: "1.5rem", fontWeight: 900, color: "var(--text-main)" }}>{free ? "Free" : `${coinCost} T-Coins`}</div>
              <EnrollButton courseId={course.id} isFree={free} coinCost={coinCost} />
              {course.pdf_syllabus && (
                <a href={course.pdf_syllabus} target="_blank" rel="noreferrer" className="btn-outline btn-sm" style={{ textAlign: "center" }}>Download syllabus</a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "2rem 1.5rem", display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: "2rem" }}>
        {outcomes.length > 0 && (
          <section>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>What you&apos;ll learn</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "0.75rem" }}>
              {outcomes.map((o, i) => (
                <div key={i} style={{ display: "flex", gap: "0.6rem", alignItems: "flex-start", color: "var(--text-secondary)" }}>
                  <CheckCircle2 size={18} style={{ color: "var(--accent-green)", flexShrink: 0, marginTop: "2px" }} /> {o}
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "1rem" }}>Syllabus</h2>
          {levels.length === 0 ? (
            <p style={{ color: "var(--text-muted)" }}>Curriculum coming soon.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {levels.map((l) => (
                <div key={l.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1.25rem" }}>
                  <h3 style={{ fontWeight: 800, color: "var(--text-main)" }}>{l.name}</h3>
                  {l.description && <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "0.25rem" }}>{l.description}</p>}
                  <div style={{ marginTop: "0.75rem", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                    {l.modules.flatMap((m) => m.lessons).map((ls) => (
                      <div key={ls.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                        {ls.isPreview ? <PlayCircle size={15} style={{ color: "var(--accent-electric)" }} /> : <Lock size={14} style={{ color: "var(--text-muted)" }} />}
                        <span>{ls.title}</span>
                        {ls.isPreview && <span style={{ fontSize: "0.7rem", color: "var(--accent-electric)", fontWeight: 700 }}>PREVIEW</span>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <CourseReviews courseId={course.id} />
      </div>
    </div>
  );
}
