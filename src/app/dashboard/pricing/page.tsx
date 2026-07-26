"use client";

/**
 * Payments are removed — the platform is 100% free and runs on T-Coins.
 * This route now redirects to the T-Coin wallet.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function PricingRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/wallet");
  }, [router]);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", color: "var(--text-muted)", gap: "1rem" }}>
      <Loader2 className="animate-spin" size={28} />
      <p>Tomorrow Skills is 100% free — taking you to your T-Coin wallet…</p>
    </div>
  );
}
