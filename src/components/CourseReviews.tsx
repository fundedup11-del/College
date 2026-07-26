"use client";

/**
 * Course reviews: aggregate + list + a star-rating form for enrolled students.
 *
 * Requirements: 4.1, 4.3, 4.4, 4.5
 */
import { useEffect, useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  listCourseReviews,
  upsertReview,
  deleteReview,
  type CourseReview,
  type RatingAggregate,
} from "@/lib/reviews";

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <div style={{ display: "inline-flex", gap: "2px" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={onChange ? 22 : 15}
          onClick={onChange ? () => onChange(n) : undefined}
          style={{
            cursor: onChange ? "pointer" : "default",
            color: n <= value ? "var(--accent-gold)" : "var(--text-muted)",
            fill: n <= value ? "var(--accent-gold)" : "transparent",
          }}
        />
      ))}
    </div>
  );
}

export default function CourseReviews({ courseId }: { courseId: string }) {
  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [aggregate, setAggregate] = useState<RatingAggregate>({ average: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [myText, setMyText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { reviews, aggregate } = await listCourseReviews(supabase, courseId);
    setReviews(reviews);
    setAggregate(aggregate);
    const { data: { user } } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    if (user) {
      const { data: enr } = await supabase
        .from("enrollments")
        .select("id")
        .eq("student_id", user.id)
        .eq("course_id", courseId)
        .eq("status", "active")
        .maybeSingle();
      setEnrolled(!!enr);
      const mine = reviews.find((r) => r.studentId === user.id);
      if (mine) {
        setMyRating(mine.rating);
        setMyText(mine.text ?? "");
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    (async () => { await load(); })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const submit = async () => {
    if (!userId) return;
    setSaving(true);
    setMessage(null);
    const res = await upsertReview(supabase, userId, courseId, myRating, myText);
    setSaving(false);
    if (res.ok) {
      setMessage("Thanks for your review!");
      void load();
    } else {
      setMessage(res.error || "Could not save your review.");
    }
  };

  const remove = async () => {
    if (!userId) return;
    await deleteReview(supabase, userId, courseId);
    setMyRating(0);
    setMyText("");
    void load();
  };

  return (
    <section>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
        <h2 style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--text-main)" }}>Reviews</h2>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "var(--accent-gold)", fontWeight: 700 }}>
          <Star size={16} style={{ fill: "var(--accent-gold)" }} /> {aggregate.average.toFixed(1)}
        </span>
        <span style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>({aggregate.count} reviews)</span>
      </div>

      {enrolled && (
        <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <h3 style={{ fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem" }}>Your review</h3>
          <Stars value={myRating} onChange={setMyRating} />
          <textarea
            value={myText}
            onChange={(e) => setMyText(e.target.value)}
            rows={3}
            placeholder="Share what you thought about this course..."
            style={{ width: "100%", marginTop: "0.75rem", padding: "0.75rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", resize: "vertical", boxSizing: "border-box" }}
          />
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem", alignItems: "center" }}>
            <button className="btn-primary btn-sm" onClick={submit} disabled={saving || myRating < 1}>
              {saving ? "Saving..." : "Submit review"}
            </button>
            {myRating > 0 && (
              <button className="btn-ghost btn-sm" onClick={remove} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "var(--accent-red)" }}>
                <Trash2 size={14} /> Delete
              </button>
            )}
            {message && <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{message}</span>}
          </div>
        </div>
      )}

      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p style={{ color: "var(--text-muted)" }}>No reviews yet. Be the first to review this course.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {reviews.map((r) => (
            <div key={r.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem", flexWrap: "wrap", gap: "0.5rem" }}>
                <strong style={{ color: "var(--text-main)" }}>{r.authorName}</strong>
                <Stars value={r.rating} />
              </div>
              {r.text && <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", margin: 0 }}>{r.text}</p>}
              {r.createdAt && <div style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginTop: "0.4rem" }}>{new Date(r.createdAt).toLocaleDateString()}</div>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
