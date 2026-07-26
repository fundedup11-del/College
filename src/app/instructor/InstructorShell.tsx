"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, BookOpen, FileEdit, MessageSquare, LogOut, Bell, Search, X } from "lucide-react";
import Image from 'next/image';
import { supabase } from "@/lib/supabase";

const navItems = [
  { href: "/instructor", icon: <LayoutDashboard size={20} />, label: "Overview" },
  { href: "/instructor/courses", icon: <BookOpen size={20} />, label: "My Courses" },
  { href: "/instructor/students", icon: <Users size={20} />, label: "My Students" },
  { href: "/instructor/assignments", icon: <FileEdit size={20} />, label: "Grade Assignments" },
  { href: "/instructor/messages", icon: <MessageSquare size={20} />, label: "Messages" },
];

export default function InstructorShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userInitials, setUserInitials] = useState("...");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const init = async () => {
      const userRes = await supabase.auth.getUser();
      const user = userRes.data.user;
      const name = user?.user_metadata?.full_name || user?.email || "";
      const parts = name.split(" ");
      setUserInitials(parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase());

      // Dynamically load unread announcement count
      const dismissed: string[] = JSON.parse(localStorage.getItem("dismissed_announcements") || "[]");
      const msgRes = await supabase.from("messages").select("id").eq("room", "announcements");
      const rows = (msgRes.data ?? []) as { id: string }[];
      setUnreadCount(rows.filter((n) => !dismissed.includes(n.id)).length);
    };
    void init();
  }, [router]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--navy-800)" }}>
      {/* Sidebar */}
      <aside style={{ 
        width: "270px", 
        background: "var(--navy-900)", 
        borderRight: "1px solid var(--primary-border)", 
        display: "flex", 
        flexDirection: "column",
        flexShrink: 0,
        position: "sticky",
        top: 0,
        height: "100vh",
        zIndex: 100,
        transition: "transform 0.3s ease",
        transform: sidebarOpen ? "translateX(0)" : undefined,
      }} className={sidebarOpen ? "sidebar-open" : "sidebar-closed"}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1.5rem", borderBottom: "1px solid var(--primary-border)" }}>
          <Link href="/instructor" style={{ display: "flex", alignItems: "center", gap: "0.75rem", textDecoration: "none" }}>
            <Image src="/logo.jpg" alt="Tomorrow Skills Logo" width={36} height={36} style={{ objectFit: "contain", borderRadius: "8px" }} unoptimized />
            <span style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--text-main)", lineHeight: 1.2 }}>Tomorrow<br/><span style={{ color: "var(--accent-electric)" }}>Instructor</span></span>
          </Link>
          <button className="hide-desktop" onClick={() => setSidebarOpen(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}><X size={18} /></button>
        </div>

        <nav style={{ padding: "1.5rem 1rem", flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em", padding: "0 0.75rem", marginBottom: "0.5rem", textTransform: "uppercase" }}>TEACHING MENU</div>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              style={{
                display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem",
                borderRadius: "10px", textDecoration: "none", transition: "all 0.2s",
                background: pathname === item.href ? "var(--accent-electric-dim)" : "transparent",
                color: pathname === item.href ? "var(--accent-electric)" : "var(--text-secondary)",
                fontWeight: pathname === item.href ? 600 : 500
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div style={{ padding: "1rem 1.25rem 1.5rem", borderTop: "1px solid var(--primary-border)", display: "flex", flexDirection: "column", gap: "1rem" }}>
          <button onClick={handleSignOut} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", color: "var(--text-muted)", padding: "0.6rem 0.75rem", borderRadius: "8px", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", cursor: "pointer", fontWeight: 500 }}>
            <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Top bar */}
        <header style={{ height: "64px", background: "var(--navy-900)", borderBottom: "1px solid var(--primary-border)", display: "flex", alignItems: "center", gap: "1rem", padding: "0 1.5rem", position: "sticky", top: 0, zIndex: 50 }}>
          {/* Hamburger — mobile only */}
          <button
            className="hide-desktop"
            onClick={() => setSidebarOpen(true)}
            style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: "0.25rem", display: "flex", alignItems: "center" }}
            aria-label="Open menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "0.6rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "0.5rem 1rem", maxWidth: "480px", position: "relative" }}>
            <Search size={18} style={{ color: "var(--text-muted)" }} />
            <input 
              type="search" 
              placeholder="Search students, courses..." 
              style={{ border: "none", background: "transparent", color: "var(--text-main)", outline: "none", width: "100%", fontSize: "0.9rem" }}
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setShowSearchResults(e.target.value.length > 0); }}
              onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
              onFocus={() => searchQuery.length > 0 && setShowSearchResults(true)}
            />
            {showSearchResults && (() => {
              const q = searchQuery.toLowerCase();
              const results = navItems.filter(n => n.label.toLowerCase().includes(q)).map(n => ({ label: n.label, href: n.href, type: "Page" }));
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
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginLeft: "auto" }}>
            <Link href="/dashboard/notifications" style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", position: "relative" }}>
              <Bell size={20} />
              {unreadCount > 0 && <span style={{ position: "absolute", top: "0", right: "0", width: "8px", height: "8px", borderRadius: "50%", background: "var(--accent-red)", border: "2px solid var(--navy-900)" }} />}
            </Link>
            <Link href="/dashboard/profile" style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--accent-green)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "0.9rem", textDecoration: "none" }}>{userInitials}</Link>
          </div>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, padding: "2rem" }} className="instructor-main-content">{children}</main>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="instructor-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @media (max-width: 900px) {
          .sidebar-closed { transform: translateX(-100%) !important; position: fixed !important; }
          .sidebar-open { transform: translateX(0) !important; position: fixed !important; }
          .instructor-main-content { padding: 1rem !important; }
          .instructor-overlay { display: block !important; }
        }
        @media (min-width: 901px) {
          .hide-desktop { display: none !important; }
          .instructor-overlay { display: none !important; }
        }
        .instructor-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.6);
          z-index: 99;
          backdrop-filter: blur(2px);
        }
      `}} />
    </div>
  );
}
