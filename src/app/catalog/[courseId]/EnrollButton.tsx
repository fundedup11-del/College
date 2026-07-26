"use client";

/**
 * Enroll CTA. Unlocks the course with T-Coins (free courses cost 0). Routes
 * unauthenticated users to login. Insufficient balance points to the wallet.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function EnrollButton({
  courseId,
  isFree,
  coinCost = 0,
}: {
  courseId: string;
  isFree: boolean;
  coinCost?: number;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  const handleEnroll = async () => {
    setLoading(true);
    setMessage(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/catalog/${courseId}`)}`);
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    try {
      const res = await fetch("/api/coins/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ courseId }),
      });
      const data = await res.json();
      setLoading(false);
      if (res.ok && data.success) {
        router.push("/dashboard/courses");
      } else if (data.insufficient) {
        setMessage("Not enough T-Coins. Earn more from your wallet (daily bonus, referrals).");
      } else {
        setMessage(data.error || "Could not unlock this course. Please try again.");
      }
    } catch {
      setLoading(false);
      setMessage("Network error. Please try again.");
    }
  };

  return (
    <div>
      <button
        className="btn-primary"
        onClick={handleEnroll}
        disabled={loading}
        style={{ width: "100%", justifyContent: "center", padding: "0.9rem", fontSize: "1rem" }}
      >
        {loading ? "Unlocking..." : isFree || coinCost <= 0 ? "Enroll for Free" : `Unlock for ${coinCost} T-Coins`}
      </button>
      {message && (
        <p style={{ color: "var(--accent-red)", fontSize: "0.85rem", marginTop: "0.5rem" }}>{message}</p>
      )}
    </div>
  );
}
