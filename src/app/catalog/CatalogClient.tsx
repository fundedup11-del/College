"use client";

/**
 * Catalog browse UI: search + category + price filters, combined. Requirements: 1.2, 1.3, 1.7
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Star, Users, Clock } from "lucide-react";
import type { CatalogCourse } from "@/lib/catalog";

export default function CatalogClient({ courses }: { courses: CatalogCourse[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [price, setPrice] = useState<"All" | "Free" | "Paid">("All");

  const categories = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => c.category && set.add(c.category));
    return ["All", ...Array.from(set).sort()];
  }, [courses]);

  const isFree = (p: string | null) => !p || /free|^r?0|^\$?0/i.test(p.trim());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.subtitle ?? "").toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.instructor ?? "").toLowerCase().includes(q);
      const matchesCategory = category === "All" || c.category === category;
      const matchesPrice =
        price === "All" || (price === "Free" ? (c.coinCost ?? 0) <= 0 : (c.coinCost ?? 0) > 0);
      return matchesQuery && matchesCategory && matchesPrice;
    });
  }, [courses, query, category, price]);

  return (
    <div style={{ padding: "0 0 4rem 0" }}>
      <header style={{ background: "var(--brand-navy)", padding: "4rem 2rem", position: "relative", overflow: "hidden", marginBottom: "2rem" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "4px", background: "linear-gradient(90deg, var(--brand-navy-mid), var(--brand-gold))" }}></div>
        <div style={{ position: "absolute", top: "-50px", right: "-50px", width: "200px", height: "200px", background: "radial-gradient(circle, rgba(201,150,90,0.15) 0%, transparent 70%)", pointerEvents: "none" }}></div>
        <div style={{ maxWidth: "1200px", margin: "0 auto", position: "relative", zIndex: 1 }}>
          <h1 style={{ fontSize: "clamp(2rem, 5vw, 3rem)", fontWeight: 900, color: "#fff", letterSpacing: "-0.03em" }}>
            Explore <span style={{ color: "var(--brand-gold)" }}>Courses</span>
          </h1>
          <p style={{ color: "rgba(255,255,255,0.7)", marginTop: "0.5rem", fontSize: "1.1rem", maxWidth: "600px", lineHeight: 1.6 }}>
            Browse our catalog and find your next certification.{" "}
            <Link href="/catalog/bundles" style={{ color: "var(--brand-gold)", fontWeight: 700, textDecoration: "none" }}>
              View bundles &rarr;
            </Link>
          </p>
        </div>
      </header>

      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 2rem" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", marginBottom: "2.5rem" }}>
          {/* Search Bar */}
          <div style={{ position: "relative", width: "100%", maxWidth: "500px" }}>
            <Search size={18} style={{ position: "absolute", left: "1.2rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
            <input
              type="search"
              placeholder="Search courses, topics, instructors..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: "100%", padding: "0.9rem 1rem 0.9rem 3rem", background: "#fff", border: "1px solid rgba(27,45,79,0.15)", borderRadius: "12px", color: "var(--text-main)", outline: "none", boxSizing: "border-box", fontSize: "1rem", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)" }}
            />
          </div>

          {/* Pill Filters */}
          <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Category</span>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    style={{
                      padding: "0.5rem 1rem",
                      borderRadius: "99px",
                      border: category === c ? "none" : "1px solid rgba(27,45,79,0.15)",
                      background: category === c ? "var(--brand-navy)" : "#fff",
                      color: category === c ? "#fff" : "var(--text-main)",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                  >
                    {c === "All" ? "All Categories" : c}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Price</span>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {["All", "Free", "Paid"].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPrice(p as any)}
                    style={{
                      padding: "0.5rem 1rem",
                      borderRadius: "99px",
                      border: price === p ? "none" : "1px solid rgba(27,45,79,0.15)",
                      background: price === p ? "var(--brand-navy)" : "#fff",
                      color: price === p ? "#fff" : "var(--text-main)",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                  >
                    {p === "All" ? "All Prices" : p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>



      {filtered.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
          No courses match your search.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1.25rem" }}>
          {filtered.map((c) => (
            <Link key={c.id} href={`/catalog/${c.id}`} style={{ textDecoration: "none" }}>
              <div style={{ background: "#fff", border: "1px solid rgba(27,45,79,0.12)", borderRadius: "12px", overflow: "hidden", height: "100%", display: "flex", flexDirection: "column", transition: "transform 0.2s, box-shadow 0.2s", boxShadow: "0 2px 4px rgba(0,0,0,0.04)" }}
                   onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.boxShadow = "0 12px 24px rgba(0,0,0,0.08)"; }}
                   onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.04)"; }}>
                <div style={{ height: "160px", background: c.coverImage ? `center/cover no-repeat url(${c.coverImage})` : "linear-gradient(135deg, var(--brand-navy), var(--brand-navy-mid))", position: "relative" }}>
                  {c.category && <span style={{ position: "absolute", top: "1rem", left: "1rem", background: "rgba(255,255,255,0.9)", color: "var(--brand-navy)", fontSize: "0.75rem", fontWeight: 700, padding: "0.25rem 0.75rem", borderRadius: "99px", backdropFilter: "blur(4px)" }}>{c.category}</span>}
                </div>
                <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "0.75rem", flex: 1 }}>
                  <h3 style={{ fontWeight: 800, color: "var(--brand-navy)", fontSize: "1.1rem", lineHeight: 1.3 }}>{c.title}</h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", flex: 1, lineHeight: 1.5 }}>{c.subtitle}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: "1rem", fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", color: "var(--brand-gold)", fontWeight: 600 }}><Star size={14} style={{ fill: "currentColor" }} /> {(c.rating ?? 4.8).toFixed(1)}</span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Users size={14} /> {(c.enrolled ?? 0).toLocaleString()}</span>
                    {c.duration && <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}><Clock size={14} /> {c.duration}</span>}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem", paddingTop: "1rem", borderTop: "1px solid rgba(27,45,79,0.08)" }}>
                    <span style={{ fontWeight: 800, color: "var(--brand-navy)", fontSize: "1.1rem" }}>{(c.coinCost ?? 0) <= 0 ? "Free" : `${c.coinCost} T-Coins`}</span>
                    <span style={{ color: "var(--brand-gold)", fontWeight: 700, fontSize: "0.9rem", display: "flex", alignItems: "center", gap: "0.2rem" }}>View <span style={{ fontSize: "1.1rem", lineHeight: 1 }}>&rarr;</span></span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  padding: "0.7rem 1rem",
  background: "var(--primary-card)",
  border: "1px solid var(--primary-border)",
  borderRadius: "8px",
  color: "var(--text-main)",
  outline: "none",
};
