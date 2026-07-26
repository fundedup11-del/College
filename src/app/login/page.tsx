"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./login.module.css";
import { GraduationCap, Smartphone, ShieldCheck, Bot, Globe, EyeOff, Eye, ArrowRight, UserCog } from "lucide-react";
import Image from 'next/image';
import { supabase } from "@/lib/supabase";
import { resolveUserRole, dashboardPathForRole } from "@/lib/auth/roles";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const router = useRouter();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOAuth = async (provider: 'google' | 'linkedin_oidc') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=/dashboard`
      }
    });
    if (error) showToast(error.message);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      showToast("Signed in successfully!");
      const userId = data.user?.id;
      const role = userId ? await resolveUserRole(supabase, userId) : "student";
      const destination = dashboardPathForRole(role);
      setTimeout(() => {
        router.push(destination);
      }, 800);
    } catch (error: any) {
      showToast(error.message);
      setLoading(false);
    }
  }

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
        <div className={styles.grid}></div>
      </div>

      <Link href="/" className={styles.backBtn}>← Back to Home</Link>

      <div className={styles.container}>
        {/* Left panel */}
        <div className={styles.left}>
          <div className={styles.leftLogo}>
            <Image src="/logo.jpg" alt="Tomorrow Skills Logo" width={42} height={42} style={{ objectFit: "contain", borderRadius: "8px" }} unoptimized />
            <span>Tomorrow <span>Skills</span></span>
          </div>
          <h2 className={styles.leftTitle}>The Future of Education Starts Here</h2>
          <p className={styles.leftDesc}>Join 15,000+ students from 80+ countries building world-class AI careers.</p>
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
            <div className={styles.cardHeader}>
              <h1 className={styles.cardTitle}>Welcome Back</h1>
              <p className={styles.cardSubtitle}>Sign in to your student portal</p>
            </div>

            <div className={styles.socialBtns}>
              <button className={styles.socialBtn} onClick={() => handleOAuth('google')}>
                <span>G</span> Continue with Google
              </button>
              <button className={styles.socialBtn} onClick={() => handleOAuth('linkedin_oidc')}>
                <span>in</span> Continue with LinkedIn
              </button>
            </div>

            <div className={styles.dividerRow}><span>or sign in with email</span></div>

            <form onSubmit={handleSubmit} className={styles.form}>
              <div className="form-group">
                <label className="form-label" htmlFor="email">Email Address</label>
                <input id="email" type="email" className="form-input" placeholder="student@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="password">Password</label>
                <div className={styles.passWrapper}>
                  <input id="password" type={showPass?"text":"password"} className="form-input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  <button type="button" className={styles.passToggle} onClick={()=>setShowPass(p=>!p)}>
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className={styles.formMeta}>
                <label className={styles.checkLabel}>
                  <input type="checkbox" /> Remember me
                </label>
                <Link href="/forgot-password" className={styles.forgotLink}>Forgot password?</Link>
              </div>

              <button type="submit" className={`btn-primary w-full ${styles.submitBtn}`} disabled={loading}>
                {loading ? <span className={styles.spinner}></span> : "Sign In →"}
              </button>
            </form>

            <p className={styles.cardFooter}>
              Don&apos;t have an account? <Link href="/register" className={styles.signupLink}>Enroll Free</Link>
            </p>

            <div style={{ marginTop: "1.5rem", display: "flex", justifyContent: "center", gap: "1.5rem", borderTop: "1px solid var(--primary-border)", paddingTop: "1.5rem" }}>
              <Link href="/login/instructor" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)", textDecoration: "none", fontWeight: 500 }}>
                <UserCog size={16} /> Instructor Login
              </Link>
              <Link href="/login/admin" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)", textDecoration: "none", fontWeight: 500 }}>
                <ShieldCheck size={16} /> Admin Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
