"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Loader2, ArrowRight } from "lucide-react";
import Image from 'next/image';
import styles from "./onboarding.module.css";

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [location, setLocation] = useState("");
  const [studyGoal, setStudyGoal] = useState("1 hour / day");
  const [learningStyle, setLearningStyle] = useState("Mixed (Video + Reading)");
  const [language, setLanguage] = useState("English");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      
      // Try to parse name from metadata if it exists
      const metaName = user.user_metadata?.full_name || user.user_metadata?.name || "";
      if (metaName) {
        const parts = metaName.split(" ");
        if (parts.length > 0) setFirstName(parts[0]);
        if (parts.length > 1) setLastName(parts.slice(1).join(" "));
      }

      setLoading(false);
    }
    init();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      setError("Please select a location.");
      return;
    }
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/auth/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          location,
          studyGoal,
          learningStyle,
          language
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save profile");

      // Successfully onboarded, redirect to dashboard
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <Loader2 className="animate-spin" size={48} color="#4f46e5" />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.bgElements}>
        <div className={styles.orb1}></div>
        <div className={styles.orb2}></div>
      </div>

      <div className={styles.card}>
        <div className={styles.header}>
          <Image src="/logo.jpg" alt="Tomorrow Skills" className={styles.logo} width={72} height={72} unoptimized />
          <h1 className={styles.title}>Welcome Aboard!</h1>
          <p className={styles.subtitle}>Before you jump into the dashboard, let&apos;s complete your profile so we can personalize your experience.</p>
        </div>

        {error && (
          <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid #ef4444", padding: "1rem", borderRadius: "8px", color: "#fca5a5", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.row}>
            <div className={styles.formGroup}>
              <label className={styles.label}>First Name</label>
              <input 
                type="text" 
                className={styles.input} 
                value={firstName} 
                onChange={(e) => setFirstName(e.target.value)} 
                required 
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Last Name</label>
              <input 
                type="text" 
                className={styles.input} 
                value={lastName} 
                onChange={(e) => setLastName(e.target.value)} 
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Country / Location</label>
            <select className={styles.select} value={location} onChange={(e) => setLocation(e.target.value)} required>
              <option value="">Select your country</option>
              <option value="South Africa">South Africa</option>
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="Nigeria">Nigeria</option>
              <option value="Kenya">Kenya</option>
              <option value="India">India</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Daily Study Goal</label>
            <select className={styles.select} value={studyGoal} onChange={(e) => setStudyGoal(e.target.value)}>
              <option>30 minutes / day</option>
              <option>1 hour / day</option>
              <option>2 hours / day</option>
              <option>3+ hours / day</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Preferred Learning Style</label>
            <select className={styles.select} value={learningStyle} onChange={(e) => setLearningStyle(e.target.value)}>
              <option>Video-first</option>
              <option>Mixed (Video + Reading)</option>
              <option>Reading-first</option>
            </select>
          </div>

          <button type="submit" className={styles.submitBtn} disabled={saving}>
            {saving ? <Loader2 size={20} className="animate-spin" /> : "Complete Setup"}
            {!saving && <ArrowRight size={20} />}
          </button>
        </form>
      </div>
    </div>
  );
}
