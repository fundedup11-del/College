"use client";

import React, { useState, useEffect, useRef } from "react";
import styles from "./profile.module.css";
import Image from 'next/image';
import { User, Camera, Star, Flame, BookOpen, Award, Clock, BarChart2, Edit2, Lock, Shield, Globe, ExternalLink, Save, ChevronRight, CheckCircle, Bell, Download, Trash2, Loader2, UploadCloud } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCourses } from "@/context/CourseContext";

// ─── Preferences Form ────────────────────────────────────────────────────────
function PreferencesForm({ showToast, userId }: { showToast: (msg: string) => void, userId: string }) {
  const [studyGoal, setStudyGoal] = useState("1 hour / day");
  const [learningStyle, setLearningStyle] = useState("Mixed (Video + Reading)");
  const [language, setLanguage] = useState("English");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase.from('profiles').select('preferences').eq('id', userId).single().then(({ data }: { data: any }) => {
      if (data?.preferences) {
        const p = data.preferences as any;
        if (p.study_goal) setStudyGoal(p.study_goal);
        if (p.learning_style) setLearningStyle(p.learning_style);
        if (p.language) setLanguage(p.language);
      }
    });
  }, [userId]);

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      preferences: { study_goal: studyGoal, learning_style: learningStyle, language }
    }).eq('id', userId);
    setSaving(false);
    if (error) showToast("Error saving preferences.");
    else showToast("✅ Preferences saved!");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div className="form-group">
        <label className="form-label">Daily Study Goal</label>
        <select className="form-select" value={studyGoal} onChange={e => setStudyGoal(e.target.value)}>
          <option>30 minutes / day</option>
          <option>1 hour / day</option>
          <option>2 hours / day</option>
          <option>3+ hours / day</option>
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Preferred Learning Style</label>
        <select className="form-select" value={learningStyle} onChange={e => setLearningStyle(e.target.value)}>
          <option>Video-first</option>
          <option>Mixed (Video + Reading)</option>
          <option>Reading-first</option>
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Language</label>
        <select className="form-select" value={language} onChange={e => setLanguage(e.target.value)}>
          <option>English</option>
          <option>Afrikaans</option>
          <option>Zulu</option>
          <option>French</option>
          <option>Portuguese</option>
        </select>
      </div>
      <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        {saving ? "Saving..." : "Save Preferences"}
      </button>
    </div>
  );
}

// ─── Notification Settings ───────────────────────────────────────────────────
function NotificationSettings({ showToast, userId }: { showToast: (msg: string) => void, userId: string }) {
  const NOTIF_ITEMS = [
    { key: "new_message", label: "New Messages", desc: "Get notified when you receive a community or admin message" },
    { key: "assignment_graded", label: "Assignment Graded", desc: "Alert when your assignment is graded with feedback" },
    { key: "exam_reminder", label: "Exam Reminders", desc: "Reminder 24h before an upcoming exam" },
    { key: "new_course", label: "New Course Announcements", desc: "When a new course or level is added" },
    { key: "certificate_ready", label: "Certificate Ready", desc: "When you unlock a new certificate" },
  ];
  const [prefs, setPrefs] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIF_ITEMS.map(n => [n.key, true]))
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    supabase.from('profiles').select('notif_prefs').eq('id', userId).single().then(({ data }: { data: any }) => {
      if (data?.notif_prefs) {
        setPrefs(p => ({ ...p, ...(data.notif_prefs as Record<string, boolean>) }));
      }
    });
  }, [userId]);

  const toggle = (key: string) => setPrefs(p => ({ ...p, [key]: !p[key] }));

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ notif_prefs: prefs }).eq('id', userId);
    setSaving(false);
    showToast(error ? "Failed to save." : "✅ Notification preferences saved!");
  };

  return (
    <div style={{ background: "var(--primary-card)", borderRadius: "12px", padding: "1.75rem", border: "1px solid var(--primary-border)" }}>
      <h3 style={{ fontWeight: 800, color: "var(--text-main)", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "1rem" }}>
        <Bell size={18} /> Notification Preferences
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {NOTIF_ITEMS.map(n => (
          <div key={n.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem", background: "rgba(0,0,0,0.02)", borderRadius: "10px", border: "1px solid var(--primary-border)", gap: "1rem" }}>
            <div>
              <div style={{ fontWeight: 700, color: "var(--text-main)", fontSize: "0.92rem" }}>{n.label}</div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.8rem", marginTop: "0.1rem" }}>{n.desc}</div>
            </div>
            <button
              onClick={() => toggle(n.key)}
              style={{ width: "46px", height: "26px", borderRadius: "13px", border: "none", cursor: "pointer", transition: "background 0.2s", background: prefs[n.key] ? "var(--accent-electric)" : "rgba(0,0,0,0.1)", position: "relative", flexShrink: 0 }}
              title={prefs[n.key] ? "Turn off" : "Turn on"}
            >
              <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "#fff", position: "absolute", top: "3px", transition: "left 0.2s", left: prefs[n.key] ? "23px" : "3px", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
            </button>
          </div>
        ))}
      </div>
      <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ marginTop: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {saving ? "Saving..." : "Save Preferences"}
      </button>
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<"info" | "security" | "notifications" | "preferences">("info");
  const { courses, enrolledCourseIds } = useCourses();
  
  // User State
  const [userId, setUserId] = useState<string>("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form State
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("South Africa"); // Keeping as default, but location field
  const [bio, setBio] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [website, setWebsite] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setEmail(user.email || "");
        
        // Fetch from new profiles table
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        if (profile) {
          setFullName(profile.full_name || "");
          setPhone(profile.phone || "");
          setCountry(profile.location || "South Africa");
          setBio(profile.bio || "");
          setLinkedin(profile.linkedin_url || "");
          setGithub(profile.github_url || "");
          setWebsite(profile.website_url || "");
          setAvatarUrl(profile.avatar_url || "");
        } else {
          // fallback to auth meta if profile doesn't exist yet
          const meta = user.user_metadata || {};
          setFullName(meta.full_name || "");
        }
      }
      setLoading(false);
    }
    loadProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert({
        id: userId,
        full_name: fullName,
        phone,
        location: country,
        bio,
        linkedin_url: linkedin,
        github_url: github,
        website_url: website,
        avatar_url: avatarUrl
      }, { onConflict: 'id' });
      
      if (error) throw error;
      showToast("Profile updated successfully!");
    } catch (err: any) {
      showToast(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !userId) return;
    const file = e.target.files[0];
    setUploadingAvatar(true);
    try {
      const filePath = `${userId}_${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file);
      if (uploadError) throw uploadError;
      
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      setAvatarUrl(urlData.publicUrl);
      
      await supabase.from('profiles').update({ avatar_url: urlData.publicUrl }).eq('id', userId);
      showToast("Avatar updated!");
    } catch (err: any) {
      showToast(err.message || "Failed to upload avatar");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) return;
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/reset-password`,
      });
      if (error) throw error;
      showToast("Password reset link sent to your email.");
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) { showToast("Password must be at least 8 characters."); return; }
    if (newPassword !== confirmNewPassword) { showToast("Passwords do not match."); return; }
    setChangingPw(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmNewPassword("");
      showToast("✅ Password changed successfully.");
    } catch (err: any) {
      showToast(err.message || "Failed to change password.");
    } finally {
      setChangingPw(false);
    }
  };

  // Stats
  let enrolledCoursesCount = enrolledCourseIds.length;
  let issuedCertsCount = 0;
  let totalScore = 0;
  let examsCount = 0;

  courses.forEach((c) => {
    c.levels?.forEach((l) => {
      if (l.certification?.issued) issuedCertsCount++;
      l.exams?.forEach((e) => {
        if (e.status === "passed" || e.status === "failed") {
          totalScore += e.score || 0;
          examsCount++;
        }
      });
    });
  });

  const avgScore = examsCount > 0 ? Math.round(totalScore / examsCount) : 0;

  // Compute skills from actual completed course levels
  const skills: { name: string; pct: number; color: string }[] = [];
  courses.forEach((c) => {
    c.levels?.forEach((l) => {
      const tl = l.modules?.reduce((s, m) => s + (m.lessons?.length || 0), 0) || 0;
      const cl = l.modules?.reduce((s, m) => s + (m.lessons?.filter((ls) => ls.done).length || 0), 0) || 0;
      const pct = tl > 0 ? Math.round((cl / tl) * 100) : 0;
      if (tl > 0) {
        skills.push({ name: l.name, pct, color: "var(--accent-electric)" });
      }
    });
  });
  const skillColors = ["var(--accent-electric)", "var(--accent-purple)", "var(--accent-gold)", "var(--accent-green)", "var(--accent-orange)"];
  skills.forEach((s, i) => { s.color = skillColors[i % skillColors.length]; });

  const timeline = [
    { event: "Joined Tomorrow Skills", date: "Recently", type: "enroll" },
  ];
  if (issuedCertsCount > 0) timeline.unshift({ event: `Earned ${issuedCertsCount} Certificates`, date: "Recently", type: "cert" });

  const tabs = [
    { id: "info", label: "Personal Info", icon: <User size={16} /> },
    { id: "security", label: "Security", icon: <Lock size={16} /> },
    { id: "notifications", label: "Notifications", icon: <Bell size={16} /> },
    { id: "preferences", label: "Preferences", icon: <Edit2 size={16} /> },
  ];

  if (loading) {
    return <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "50vh", color: "var(--text-muted)" }}><Loader2 className="animate-spin" /></div>;
  }

  const userInitials = fullName ? fullName.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() : "TC";

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "var(--shadow-lg)", fontWeight: 500, fontSize: "0.9rem" }}>
          {toastMessage}
        </div>
      )}
      
      {/* Header banner */}
      <div className={styles.banner}>
        <div className={styles.bannerGlow} />
        <div className={styles.bannerContent}>
          <div className={styles.avatarWrap}>
            {avatarUrl ? (
              <Image src={avatarUrl} alt="Avatar" className={styles.avatar} style={{ objectFit: 'cover', borderRadius: '50%' }} width={90} height={90} unoptimized />
            ) : (
              <div className={styles.avatar}>{userInitials}</div>
            )}
            <button className={styles.avatarEdit} title="Change Photo" onClick={() => fileInputRef.current?.click()}>
              {uploadingAvatar ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
            </button>
            <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" onChange={handleAvatarUpload} />
          </div>
          <div className={styles.bannerInfo}>
            <h1 className={styles.name}>{fullName || "Student"}</h1>
            <p className={styles.role}>Student · Tomorrow Skills</p>
            <div className={styles.bannerBadges}>
              <span className={styles.countryBadge}>{country}</span>
            </div>
          </div>
          <div className={styles.bannerStats}>
            {[
              { v: enrolledCoursesCount.toString(), l: "Courses", icon: <BookOpen size={14} /> },
              { v: issuedCertsCount.toString(), l: "Certificates", icon: <Award size={14} /> },
              { v: `${avgScore}%`, l: "Avg Score", icon: <BarChart2 size={14} /> },
            ].map((s, i) => (
              <div key={i} className={styles.bannerStat}>
                <div className={styles.bannerStatVal}>{s.v}</div>
                <div className={styles.bannerStatLabel}>{s.icon} {s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`${styles.tab} ${activeTab === t.id ? styles.tabActive : ""}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        {/* Left column */}
        <div className={styles.leftCol}>
          {/* Skills */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}><BarChart2 size={18} /> Skills Acquired</h3>
            <div className={styles.skills}>
              {skills.map((s, i) => (
                <div key={i} className={styles.skill}>
                  <div className={styles.skillHeader}>
                    <span>{s.name}</span>
                    <span style={{ color: s.color, fontWeight: 700 }}>{s.pct}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${s.pct}%`, background: `linear-gradient(90deg,${s.color},${s.color}80)` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Learning Timeline */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}><Clock size={18} /> Learning Timeline</h3>
            <div className={styles.timeline}>
              {timeline.map((t, i) => (
                <div key={i} className={styles.timelineItem}>
                  <div className={styles.timelineDot} style={{
                    background: t.type === "cert" ? "var(--accent-gold)" :
                      t.type === "complete" ? "var(--accent-green)" :
                        t.type === "quiz" ? "var(--accent-purple)" :
                          t.type === "assignment" ? "var(--accent-orange)" : "var(--accent-electric)"
                  }} />
                  <div className={styles.timelineContent}>
                    <div className={styles.timelineEvent}>{t.event}</div>
                    <div className={styles.timelineDate}>{t.date}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className={styles.rightCol}>
          {activeTab === "info" && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle}><Edit2 size={18} /> Personal Information</h3>
              <form className={styles.form} onSubmit={handleSaveProfile}>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" value={fullName} onChange={e => setFullName(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input type="email" className="form-input" value={email} disabled />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input type="tel" className="form-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+27 82 123 4567" />
                </div>
                <div className="form-group">
                  <label className="form-label">Location / Country</label>
                  <select className="form-select" value={country} onChange={e => setCountry(e.target.value)}>
                    <option>South Africa</option>
                    <option>Nigeria</option>
                    <option>Kenya</option>
                    <option>Ghana</option>
                    <option>United Kingdom</option>
                    <option>United States</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Bio</label>
                  <textarea className="form-input" rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="Passionate about AI..." />
                </div>
                <div className={styles.cardTitle} style={{ marginTop: "1.5rem", marginBottom: "1rem", fontSize: "0.9rem" }}>
                  <Globe size={16} /> Social Links
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><ExternalLink size={14} /> LinkedIn Profile</label>
                  <input className="form-input" value={linkedin} onChange={e => setLinkedin(e.target.value)} placeholder="https://linkedin.com/in/johndoe" />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><ExternalLink size={14} /> GitHub</label>
                  <input className="form-input" value={github} onChange={e => setGithub(e.target.value)} placeholder="https://github.com/johndoe" />
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><Globe size={14} /> Personal Website</label>
                  <input className="form-input" value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://johndoe.dev" />
                </div>
                <button type="submit" className="btn-primary" style={{ marginTop: "0.5rem" }} disabled={saving}>
                  {saving ? <Loader2 size={16} className="animate-spin" style={{ marginRight: "0.5rem" }} /> : <Save size={16} style={{ marginRight: "0.5rem" }} />} 
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </form>
            </div>
          )}

          {activeTab === "security" && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle}><Shield size={18} /> Security Settings</h3>

              {/* In-app password change */}
              <form onSubmit={handleChangePassword} style={{ marginBottom: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ fontWeight: 700, color: "var(--text-main)", fontSize: "0.95rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Lock size={16} color="var(--accent-electric)" /> Change Password
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <input type="password" className="form-input" placeholder="Min 8 characters" value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm New Password</label>
                  <input type="password" className="form-input" placeholder="Repeat new password" value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)} autoComplete="new-password" />
                </div>
                <button type="submit" className="btn-primary" disabled={changingPw} style={{ display: "flex", alignItems: "center", gap: "0.5rem", justifyContent: "center" }}>
                  {changingPw ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                  {changingPw ? "Updating..." : "Update Password"}
                </button>
              </form>

              <div className={styles.securityList}>
                <div className={styles.securityItem}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <div style={{ color: "var(--accent-electric)" }}><Lock size={18} /></div>
                    <div>
                      <div className={styles.securityLabel}>Forgot your password?</div>
                      <div className={styles.securityValue}>Get a secure reset link by email</div>
                    </div>
                  </div>
                  <button onClick={handleResetPassword} className="btn-outline btn-sm">
                    Send Reset Link <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <NotificationSettings showToast={showToast} userId={userId} />
          )}

          {activeTab === "preferences" && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle}><Edit2 size={18} /> Learning Preferences</h3>
              <PreferencesForm showToast={showToast} userId={userId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
