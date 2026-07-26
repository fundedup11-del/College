"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import styles from "./register.module.css";
import { supabase } from "@/lib/supabase";

import { GraduationCap, Smartphone, ShieldCheck, Bot, Globe, CheckCircle } from "lucide-react";
import Image from 'next/image';

export default function RegisterPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [country, setCountry] = useState("South Africa");
  const [refCode, setRefCode] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  // Capture a referral code from the invite link (?ref=CODE).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) Promise.resolve().then(() => setRefCode(ref.toUpperCase()));
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOAuth = async (provider: "google" | "linkedin_oidc") => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?redirect=/dashboard` },
    });
    if (error) showToast(error.message);
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${siteUrl}/verify-success`,
          // `ref` is read by the handle_new_user DB trigger to credit the referrer.
          data: {
            role: "student",
            first_name: firstName,
            last_name: lastName,
            full_name: `${firstName} ${lastName}`.trim(),
            country,
            ref: refCode.trim().toUpperCase() || null,
          },
        },
      });

      if (authError) throw authError;
      if (data.session === null) setNeedsVerification(true);

      // Send branded welcome email (fire and forget — never block registration)
      fetch("/api/auth/welcome", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, firstName }),
      }).catch(() => {});

      showToast("Account created! You've been credited 100 T-Coins 🎉");
      setStep(2);
    } catch (error: any) {
      showToast(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toastMessage}
        </div>
      )}
      <div className={styles.bg}>
        <div className={styles.orb1}></div>
        <div className={styles.orb2}></div>
      </div>
      <Link href="/" className={styles.backBtn}>← Back to Home</Link>

      <div className={styles.container}>
        {/* Left panel */}
        <div className={styles.left}>
          <div className={styles.leftLogo}>
            <Image src="/logo.jpg" alt="Tomorrow Skills Logo" width={42} height={42} style={{ objectFit: "contain", borderRadius: "8px" }} unoptimized />
            <span>Tomorrow <span>Skills</span></span>
          </div>
          <h2 className={styles.leftTitle}>Start Your Tech Career Today</h2>
          <p className={styles.leftDesc}>Join 15,000+ students from 80+ countries building world-class AI and tech careers.</p>
          <div className={styles.leftFeatures}>
            {[
              { icon: <GraduationCap size={16} />, text: "6-Level AI Certification Path" },
              { icon: <Smartphone size={16} />, text: "Learn from any device, anywhere" },
              { icon: <ShieldCheck size={16} />, text: "Blockchain-verified credentials" },
              { icon: <Bot size={16} />, text: "AI-powered personalized learning" },
              { icon: <Globe size={16} />, text: "Global community & mentorship" }
            ].map((f,i)=>(
              <div key={i} className={styles.leftFeature} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {f.icon} {f.text}
              </div>
            ))}
          </div>
          <div className={styles.leftTestimonial}>
            <p>&ldquo;Tomorrow Skills completely changed my career trajectory. The certifications are genuinely respected.&rdquo;</p>
            <div className={styles.leftTestimonialAuthor}>
              <div className={styles.leftTestimonialAvatar}>AM</div>
              <div><strong>Aisha Mensah</strong><br/><span>ML Engineer at Andela</span></div>
            </div>
          </div>
        </div>

        {/* Right panel – form */}
        <div className={styles.right}>
          <div className={styles.card}>
            {step === 1 && (
              <>
                <h1 className={styles.cardTitle}>Create Your Free Account</h1>
                <p className={styles.cardSubtitle}>100% free learning. Get <strong>100 T-Coins</strong> on signup to unlock your first course.</p>

                <div className={styles.socialBtns}>
                  <button type="button" className={styles.socialBtn} onClick={() => handleOAuth("google")}><span>G</span>Sign up with Google</button>
                  <button type="button" className={styles.socialBtn} onClick={() => handleOAuth("linkedin_oidc")}><span>in</span>Sign up with LinkedIn</button>
                </div>
                <div className={styles.divider}><span>or with email</span></div>

                <form className={styles.form} onSubmit={handleStep1Submit}>
                  <div className={styles.formRow}>
                    <div className="form-group">
                      <label className="form-label">First Name</label>
                      <input className="form-input" placeholder="Alexandra" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Last Name</label>
                      <input className="form-input" placeholder="Johnson" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input type="email" className="form-input" placeholder="alexandra@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input type="password" className="form-input" placeholder="Min 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Country</label>
                    <select className="form-select" value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option>South Africa</option>
                      <option>Nigeria</option>
                      <option>Kenya</option>
                      <option>Ghana</option>
                      <option>United States</option>
                      <option>United Kingdom</option>
                      <option>India</option>
                      <option>Canada</option>
                      <option>Australia</option>
                      <option>UAE</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Referral Code (optional)</label>
                    <input className="form-input" placeholder="Friend's code — you both win" value={refCode} onChange={(e) => setRefCode(e.target.value.toUpperCase())} style={{ letterSpacing: "0.08em", textTransform: "uppercase" }} />
                  </div>
                  <label className={styles.checkLabel}>
                    <input type="checkbox" required />
                    <span>I agree to the <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link></span>
                  </label>
                  <button type="submit" className="btn-primary w-full" style={{ justifyContent: "center", padding: "0.9rem", marginTop: "0.5rem" }} disabled={loading}>
                    {loading ? <span className={styles.spinner}></span> : "Create Free Account →"}
                  </button>
                </form>
                <p className={styles.loginLink}>Already have an account? <Link href="/login">Sign In</Link></p>
              </>
            )}

            {step === 2 && (
              <div className={`${styles.cardSuccess}`}>
                <div className={styles.successIcon} style={{ color: "#10B981" }}><CheckCircle size={64} style={{ margin: "0 auto", marginBottom: "1rem" }} /></div>
                <h1 className={styles.cardTitle}>You&apos;re In!</h1>
                <p className={styles.cardSubtitle}>Welcome to Tomorrow Skills, {firstName}! You&apos;ve earned 100 T-Coins to start learning.</p>
                <div className={styles.successFeatures}>
                  {[`Account created for ${email}`, `100 T-Coins credited`, refCode ? `Referral code applied` : `Profile saved (${country})`].map((f, i) => (
                    <div key={i} className={styles.successFeature}>✓ {f}</div>
                  ))}
                </div>
                {needsVerification ? (
                  <>
                    <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--accent-red)", padding: "1rem", borderRadius: "8px", marginBottom: "1.5rem" }}>
                      <p style={{ fontSize: "0.9rem", color: "var(--accent-red)", margin: 0, fontWeight: 600 }}>⚠️ Email Verification Required</p>
                      <p style={{ fontSize: "0.85rem", color: "var(--text-main)", margin: "0.5rem 0 0" }}>We&apos;ve sent a verification link to <strong>{email}</strong>. Click it to activate your account, then log in.</p>
                    </div>
                    <Link href="/login" className="btn-primary btn-lg w-full" style={{ justifyContent: "center" }}>Go to Login →</Link>
                  </>
                ) : (
                  <>
                    <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>Your account is fully activated. Jump into your dashboard and claim your daily bonus!</p>
                    <Link href="/dashboard" className="btn-primary btn-lg w-full" style={{ justifyContent: "center" }}>Go to Dashboard →</Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
