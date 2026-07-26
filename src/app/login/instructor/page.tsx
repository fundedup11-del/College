"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../login.module.css";
import { ShieldCheck, EyeOff, Eye, UserCog, User } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { resolveUserRole } from "@/lib/auth/roles";

export default function InstructorLogin() {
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      
      const role = data.user?.id ? await resolveUserRole(supabase, data.user.id) : "student";
      if (role !== "instructor" && role !== "admin") {
        showToast("Access Denied: You are not registered as an instructor.");
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }
      
      showToast("Instructor access granted. Redirecting...");
      setTimeout(() => {
        router.push("/instructor");
      }, 800);
    } catch (error: any) {
      showToast(error.message);
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--accent-electric)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toastMessage}
        </div>
      )}
      <div className={styles.bg}>
        <div className={styles.grid}></div>
      </div>

      <Link href="/" className={styles.backBtn}>← Back to Home</Link>

      <div className={styles.container} style={{ justifyContent: "center" }}>
        {/* Right panel – form */}
        <div className={styles.right} style={{ maxWidth: "480px", margin: "0 auto", flex: "none", width: "100%" }}>
          <div className={styles.card} style={{ border: "1px solid rgba(124, 58, 237, 0.3)", boxShadow: "0 8px 32px rgba(124, 58, 237, 0.1)" }}>
            <div className={styles.cardHeader} style={{ textAlign: "center" }}>
              <UserCog size={48} color="var(--accent-purple)" style={{ margin: "0 auto 1rem" }} />
              <h1 className={styles.cardTitle}>Instructor Portal</h1>
              <p className={styles.cardSubtitle}>Sign in to manage your courses and students</p>
            </div>

            <form onSubmit={handleSubmit} className={styles.form}>
              <div className="form-group">
                <label className="form-label" htmlFor="email">Instructor Email</label>
                <input id="email" type="email" className="form-input" placeholder="instructor@tomorrowskills.co.za" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
              </div>

              <button type="submit" className={`btn-primary w-full ${styles.submitBtn}`} style={{ background: "var(--accent-purple)", borderColor: "var(--accent-purple)", color: "#fff" }} disabled={loading}>
                {loading ? <span className={styles.spinner}></span> : "Instructor Login →"}
              </button>
            </form>

            <div style={{ marginTop: "2rem", display: "flex", justifySelf: "center", justifyContent: "space-between", borderTop: "1px solid var(--primary-border)", paddingTop: "1.5rem" }}>
              <Link href="/login" style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)", textDecoration: "none", fontWeight: 500 }}>
                <User size={16} /> Student Login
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
