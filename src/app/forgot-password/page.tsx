"use client";
import Link from "next/link";
import { useState } from "react";
import styles from "../login/login.module.css";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${siteUrl}/reset-password`,
      });
      if (error) throw error;
      setSuccess(true);
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.bg}>
        <div className={styles.orb1}></div>
        <div className={styles.orb2}></div>
        <div className={styles.grid}></div>
      </div>

      <Link href="/login" className={styles.backBtn}>← Back to Login</Link>

      <div className={styles.container} style={{ maxWidth: "500px", margin: "0 auto", gridTemplateColumns: "1fr" }}>
        <div className={styles.card}>
          {!success ? (
            <>
              <div className={styles.cardHeader}>
                <h1 className={styles.cardTitle}>Reset Password</h1>
                <p className={styles.cardSubtitle}>Enter your email address and we&apos;ll send you a link to reset your password.</p>
              </div>

              <form onSubmit={handleSubmit} className={styles.form}>
                <div className="form-group">
                  <label className="form-label" htmlFor="email">Email Address</label>
                  <input id="email" type="email" className="form-input" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>

                {errorMsg && <div style={{ color: "var(--accent-red)", fontSize: "0.85rem", marginTop: "0.5rem" }}>{errorMsg}</div>}

                <button type="submit" className={`btn-primary w-full ${styles.submitBtn}`} disabled={loading} style={{ marginTop: "1rem" }}>
                  {loading ? <span className={styles.spinner}></span> : "Send Reset Link →"}
                </button>
              </form>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "2rem 0" }}>
              <CheckCircle2 size={48} color="var(--accent-green)" style={{ margin: "0 auto 1rem auto" }} />
              <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.5rem", color: "var(--text-main)" }}>Check your email</h2>
              <p style={{ color: "var(--text-muted)", marginBottom: "2rem" }}>We&apos;ve sent a password reset link to your email address. Please check your spam folder if you don&apos;t see it.</p>
              <Link href="/login" className="btn-outline" style={{ display: "inline-flex", justifyContent: "center" }}>Return to Login</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
