"use client";
import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function VerifySuccessPage() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "var(--navy-800)", color: "var(--text-main)" }}>
      <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "3rem", textAlign: "center", maxWidth: "480px", width: "90%" }}>
        <CheckCircle size={64} style={{ color: "var(--accent-green)", margin: "0 auto 1.5rem" }} />
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "1rem" }}>Email Verified!</h1>
        <p style={{ color: "var(--text-muted)", marginBottom: "2rem", fontSize: "1.1rem" }}>
          Your email address has been successfully verified. Your account is now fully active.
        </p>
        <Link href="/dashboard" className="btn-primary" style={{ display: "inline-block", width: "100%", padding: "1rem", fontSize: "1.1rem" }}>
          Go to Dashboard →
        </Link>
      </div>
    </div>
  );
}
