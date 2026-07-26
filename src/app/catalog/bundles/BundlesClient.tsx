"use client";

/**
 * Bundles browse + enroll UI. Free bundles enroll immediately via the server
 * route; paid bundles route through the pricing/checkout flow first.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { isBundleFree, type Bundle } from "@/lib/bundles";

export default function BundlesClient({
  bundles,
  courseTitleById,
}: {
  bundles: Bundle[];
  courseTitleById: Record<string, string>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  const handleGet = async (bundle: Bundle) => {
    setMessage(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent("/catalog/bundles")}`);
      return;
    }

    if (!isBundleFree(bundle.price)) {
      router.push(`/dashboard/pricing?bundle=${encodeURIComponent(bundle.id)}`);
      return;
    }

    setBusyId(bundle.id);
    const { data: { session } } = await supabase.auth.getSession();
    try {
      const res = await fetch("/api/bundles/enroll", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ bundleId: bundle.id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        router.push("/dashboard/courses");
      } else {
        setMessage(data.error || "Could not unlock this bundle. Please try again.");
      }
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "2rem" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "clamp(1.6rem, 4vw, 2.4rem)", fontWeight: 900, color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <Package size={30} color="var(--accent-electric)" /> Course Bundles
        </h1>
        <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>
          Save by enrolling in multiple courses at once.
        </p>
      </header>

      {message && (
        <p style={{ color: "var(--accent-red)", fontSize: "0.9rem", marginBottom: "1rem" }}>{message}</p>
      )}

      {bundles.length === 0 ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)", background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)" }}>
          No bundles available right now.
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "1.25rem" }}>
          {bundles.map((b) => (
            <div key={b.id} style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "14px", padding: "1.5rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <h3 style={{ fontWeight: 800, color: "var(--text-main)", fontSize: "1.2rem" }}>{b.name}</h3>
              {b.description && <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>{b.description}</p>}
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                {b.courseIds.map((cid) => (
                  <li key={cid} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem", color: "var(--text-main)" }}>
                    <Check size={15} color="var(--accent-green)" /> {courseTitleById[cid] || cid}
                  </li>
                ))}
              </ul>
              <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "0.5rem" }}>
                <span style={{ fontWeight: 900, color: "var(--text-main)", fontSize: "1.1rem" }}>
                  {isBundleFree(b.price) ? "Free" : b.price}
                </span>
                <button
                  className="btn-primary btn-sm"
                  disabled={busyId === b.id}
                  onClick={() => handleGet(b)}
                >
                  {busyId === b.id ? "Unlocking..." : isBundleFree(b.price) ? "Get Bundle" : "Buy Bundle"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
