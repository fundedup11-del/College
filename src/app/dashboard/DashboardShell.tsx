"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, BookOpen, PlayCircle, FileEdit, ClipboardList, Award, TrendingUp, Users, User, CreditCard, Search, Bell, LogOut, X, MessageSquare, FileCheck, Coins, Trophy, GraduationCap, CheckCircle, Video } from "lucide-react";
import Image from 'next/image';
import styles from "./layout.module.css";
import { supabase } from "@/lib/supabase";
import { useCourses } from "@/context/CourseContext";
import { getDismissedAnnouncements } from "@/lib/announcements";

const navItems = [
  { href: "/dashboard", icon: <LayoutDashboard size={20} />, label: "Dashboard" },
  { href: "/catalog", icon: <Search size={20} />, label: "Browse Catalog" },
  { href: "/dashboard/courses", icon: <BookOpen size={20} />, label: "My Courses" },
  { href: "/dashboard/live", icon: <Video size={20} />, label: "Live Sessions" },
  { href: "/dashboard/learn", icon: <PlayCircle size={20} />, label: "Continue Learning" },
  { href: "/dashboard/assignments", icon: <FileEdit size={20} />, label: "Assignments" },
  { href: "/dashboard/exams", icon: <ClipboardList size={20} />, label: "Exams" },
  { href: "/dashboard/certificates", icon: <Award size={20} />, label: "Certificates" },
  { href: "/dashboard/peer-reviews", icon: <FileCheck size={20} />, label: "Peer Reviews" },
  { href: "/dashboard/attendance", icon: <CheckCircle size={20} />, label: "Attendance Log" },
  { href: "/dashboard/progress", icon: <TrendingUp size={20} />, label: "Progress" },
  { href: "/dashboard/community", icon: <Users size={20} />, label: "Community" },
  { href: "/dashboard/messages", icon: <MessageSquare size={20} />, label: "Direct Messages" },
  { href: "/dashboard/wallet", icon: <Coins size={20} />, label: "T-Coin Wallet" },
  { href: "/dashboard/leaderboard", icon: <Trophy size={20} />, label: "Leaderboard" },
  { href: "/afterschool", icon: <GraduationCap size={20} />, label: "Afterschool" },
  { href: "/dashboard/profile", icon: <User size={20} />, label: "Profile" },
];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userInitials, setUserInitials] = useState("...");
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [coinBalance, setCoinBalance] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();
  const { courses } = useCourses();

  // Calculate real overall progress
  let totalLessons = 0;
  let doneLessons = 0;
  courses.forEach(c => c.levels?.forEach(l => l.modules?.forEach(m => m.lessons?.forEach(lsn => {
    totalLessons++;
    if (lsn.done) doneLessons++;
  }))));
  const overallProgress = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const name = user.user_metadata?.full_name || user.email || "";
      const parts = name.split(" ");
      setUserInitials(parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase());
      // Authoritative role lives in students.role (not user_metadata).
      const { data: prof } = await supabase.from("students").select("role, t_coins").eq("id", user.id).maybeSingle();
      const role = (prof as { role?: string } | null)?.role;
      setIsAdmin(role === "admin" || role === "instructor");
      setCoinBalance((prof as { t_coins?: number } | null)?.t_coins ?? 0);
      setAuthChecked(true);

      // Load unread notification count from announcements (server-synced dismissals)
      const dismissed = await getDismissedAnnouncements(supabase, user.id);
      const msgRes = await supabase.from("messages").select("id").eq("room", "announcements");
      const rows = (msgRes.data ?? []) as { id: string }[];
      setUnreadCount(rows.filter((n) => !dismissed.has(n.id)).length);
    };
    void init();
  }, [router]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (!authChecked) {
    return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "var(--navy-800)", color: "var(--text-muted)" }}>Loading...</div>;
  }

  return (
    <div className={styles.shell}>
      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.sidebarLogo}>
            <Image src="/logo.jpg" alt="Tomorrow Skills Logo" width={36} height={36} style={{ objectFit: "contain", borderRadius: "8px" }} unoptimized />
            <span>Tomorrow <span>Skills</span></span>
          </Link>
          <button className={styles.sidebarClose} onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>

        <nav className={styles.sidebarNav}>
          <div className={styles.sidebarSection}>MAIN MENU</div>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`${styles.sidebarLink} ${pathname === item.href ? styles.sidebarLinkActive : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className={styles.sidebarLinkIcon}>{item.icon}</span>
              <span>{item.label}</span>
              {pathname === item.href && <span className={styles.sidebarLinkDot}></span>}
            </Link>
          ))}

          {/* Admin links — only shown to admin/instructor roles */}
          {isAdmin && (
            <>
              <div className={styles.sidebarSection} style={{ marginTop: '1.5rem' }}>ADMINISTRATION</div>
              <Link href="/dashboard/admin/courses" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/courses" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><Award size={20} /></span>
                <span>Course Admin</span>
              </Link>
              <Link href="/dashboard/admin/payments" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/payments" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><CreditCard size={20} /></span>
                <span>Payments Admin</span>
              </Link>
              <Link href="/dashboard/admin/assignments" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/assignments" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><Search size={20} /></span>
                <span>Assignment Review</span>
              </Link>
              <Link href="/dashboard/admin/students" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/students" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><Users size={20} /></span>
                <span>Students</span>
              </Link>
              <Link href="/dashboard/admin/analytics" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/analytics" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><TrendingUp size={20} /></span>
                <span>Analytics</span>
              </Link>
              <Link href="/dashboard/admin/afterschools" className={`${styles.sidebarLink} ${pathname === "/dashboard/admin/afterschools" ? styles.sidebarLinkActive : ""}`} onClick={() => setSidebarOpen(false)}>
                <span className={styles.sidebarLinkIcon}><GraduationCap size={20} /></span>
                <span>Afterschool Review</span>
              </Link>
            </>
          )}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.sidebarLevel}>
            <div className={styles.sidebarLevelInfo}>
              <span>Overall Progress</span>
              <span style={{color: "var(--accent-electric)"}}>{overallProgress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${overallProgress}%` }}></div>
            </div>
          </div>
          <button onClick={handleSignOut} className={styles.sidebarLogout} style={{ background: "none", border: "none", cursor: "pointer", width: "100%", textAlign: "left" }}>
            <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && <div className={styles.overlay} onClick={() => setSidebarOpen(false)} />}

      {/* Main area */}
      <div className={styles.main}>
        {/* Top bar */}
        <header className={styles.topbar}>
          <button className={styles.menuBtn} onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <span></span><span></span><span></span>
          </button>
          <div className={styles.topbarSearch} style={{ position: "relative" }}>
            <Search size={18} style={{ color: "var(--text-muted)" }} />
            <input
              type="search"
              placeholder="Search courses, modules, exams..."
              className={styles.topbarSearchInput}
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setShowSearchResults(e.target.value.length > 0); }}
              onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
              onFocus={() => searchQuery.length > 0 && setShowSearchResults(true)}
            />
            {showSearchResults && (() => {
              const q = searchQuery.toLowerCase();
              const results = [
                ...navItems.filter(n => n.label.toLowerCase().includes(q)).map(n => ({ label: n.label, href: n.href, type: "Page" })),
                ...courses.filter(c => c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)).map(c => ({ label: c.title, href: "/dashboard/learn", type: "Course" })),
              ].slice(0, 6);
              return results.length > 0 ? (
                <div style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, right: 0, background: "#fff", border: "1px solid var(--primary-border)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 999, overflow: "hidden" }}>
                  {results.map((r, i) => (
                    <button key={i} onClick={() => { router.push(r.href); setSearchQuery(""); setShowSearchResults(false); }}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: "0.75rem 1rem", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", borderTop: i > 0 ? "1px solid var(--primary-border)" : "none", color: "var(--text-main)", fontSize: "0.9rem" }}>
                      <span>{r.label}</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--accent-electric)", fontWeight: 700 }}>{r.type}</span>
                    </button>
                  ))}
                </div>
              ) : null;
            })()}
          </div>
          <div className={styles.topbarRight}>
              <Link href="/dashboard/wallet" title="T-Coin Wallet" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "linear-gradient(135deg, #fff5d6, #ffe9a8)", border: "1px solid #f0c14b", borderRadius: "999px", padding: "0.3rem 0.7rem 0.3rem 0.35rem", textDecoration: "none", fontWeight: 800, color: "#7a5a06" }}>
                <span style={{ width: 22, height: 22, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 30% 30%, #ffe27a, #f0b429 55%, #c8881f)", color: "#5b3d04", fontWeight: 900, fontSize: 12, border: "1px solid #ffd24d" }}>T</span>
                {coinBalance.toLocaleString()}
              </Link>
              <Link href="/dashboard/notifications" className="btn-icon" title="Notifications" style={{ position: "relative" }}>
                <Bell size={20} />
                {unreadCount > 0 && <span style={{ position: "absolute", top: "4px", right: "4px", width: "8px", height: "8px", borderRadius: "50%", background: "#ef4444", border: "2px solid #fff" }} />}
              </Link>
              <Link href="/dashboard/community" className="btn-icon" title="Messages">
                <MessageSquare size={20} />
              </Link>
              <div className={styles.topbarAvatar}>{userInitials}</div>
            </div>
        </header>

        {/* Page content */}
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
