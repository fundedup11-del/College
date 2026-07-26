"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Lock, Eye, EyeOff, CheckCircle, Loader2 } from "lucide-react";
import styles from "../login/login.module.css";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    // Supabase automatically processes the token from the URL hash
    // and establishes a session. We just need to wait for the session.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: any) => {
      if (event === "PASSWORD_RECOVERY") {
        // Session is ready, user can now set a new password
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
      setTimeout(() => router.push("/login"), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container} style={{ gridTemplateColumns: "1fr", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--navy-800)" }}>
      <div className={styles.right} style={{ maxWidth: "440px", width: "100%", margin: "0 auto" }}>
        <Link href="/" className={styles.backBtn}>← Back to Home</Link>

        {done ? (
          <div style={{ textAlign: "center" }}>
            <CheckCircle size={56} style={{ color: "var(--accent-green)", margin: "0 auto 1.5rem" }} />
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--text-main)", marginBottom: "0.75rem" }}>Password Updated!</h1>
            <p style={{ color: "var(--text-secondary)" }}>Your password has been successfully changed. Redirecting you to login...</p>
          </div>
        ) : (
          <form onSubmit={handleReset} className={styles.form}>
            <div className={styles.logo}>
              <Lock size={28} style={{ color: "var(--accent-electric)" }} />
            </div>
            <h1 className={styles.title}>Set New Password</h1>
            <p className={styles.subtitle}>Enter your new password below.</p>

            {error && (
              <div style={{ background: "var(--accent-red-dim)", color: "var(--accent-red)", padding: "0.75rem 1rem", borderRadius: "8px", fontSize: "0.9rem", marginBottom: "1rem" }}>
                {error}
              </div>
            )}

            <div className="form-group" style={{ position: "relative" }}>
              <label className="form-label">New Password</label>
              <input
                type={showPassword ? "text" : "password"}
                className="form-input"
                placeholder="Min 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: "absolute", right: "12px", top: "34px", background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <input
                type="password"
                className="form-input"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary" style={{ width: "100%", justifyContent: "center", padding: "0.9rem", marginTop: "0.5rem" }} disabled={loading}>
              {loading ? <Loader2 size={18} className="animate-spin" style={{ marginRight: "0.5rem" }} /> : null}
              {loading ? "Updating..." : "Update Password →"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
