"use client";
import { useState, useEffect } from "react";
import { Video, Calendar, Users, ArrowRight, ExternalLink } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function LiveSessionsPage() {
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [role, setRole] = useState<string>("student");
  const [fullName, setFullName] = useState<string>("");

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase.from("students").select("role, full_name, first_name").eq("id", user.id).maybeSingle();
      if (profile) {
        setRole(profile.role || "student");
        setFullName(profile.full_name || profile.first_name || "Student");
      }
    };
    fetchUser();
  }, []);

  const handleJoin = (roomName: string) => {
    setActiveRoom(roomName);
  };

  if (activeRoom) {
    // Generate Jitsi URL (a common open-source alternative used for "in-app" meetings without API keys)
    // We add userInfo in the hash fragment for auto-filling the name
    const domain = "meet.jit.si";
    const jitsiUrl = `https://${domain}/${activeRoom}#userInfo.displayName="${encodeURIComponent(fullName)}"`;

    return (
      <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 120px)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--brand-navy)" }}>Live Classroom: {activeRoom.replace("TomorrowSkills-", "")}</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>Your connection is secure and encrypted.</p>
          </div>
          <button 
            onClick={() => setActiveRoom(null)}
            style={{ padding: "0.5rem 1rem", background: "var(--accent-red)", color: "#fff", border: "none", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }}
          >
            Leave Session
          </button>
        </div>
        <div style={{ flex: 1, background: "#000", borderRadius: "12px", overflow: "hidden", border: "1px solid var(--primary-border)" }}>
          <iframe 
            src={jitsiUrl}
            allow="camera; microphone; display-capture; fullscreen"
            style={{ width: "100%", height: "100%", border: "none" }}
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1000px" }}>
      <header style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 900, color: "var(--brand-navy)", letterSpacing: "-0.03em" }}>Live Sessions</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "1rem", marginTop: "0.5rem" }}>
          Join live classes, office hours, and mentorship sessions directly within the platform.
        </p>
      </header>

      {/* Embedded Meeting Option */}
      <div style={{ background: "#fff", border: "1px solid rgba(27,45,79,0.12)", borderRadius: "16px", padding: "2rem", marginBottom: "2rem", boxShadow: "var(--shadow-sm)" }}>
        <div style={{ display: "flex", gap: "1.5rem", alignItems: "flex-start" }}>
          <div style={{ width: "50px", height: "50px", background: "var(--brand-navy)", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brand-gold)", flexShrink: 0 }}>
            <Video size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--brand-navy)", marginBottom: "0.5rem" }}>In-App Classroom</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem", marginBottom: "1.5rem", lineHeight: 1.6 }}>
              Jump into our native embedded video rooms. No extensions or extra apps required. Ideal for office hours and group discussions.
            </p>
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
              <button onClick={() => handleJoin("TomorrowSkills-GeneralRoom")} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1.25rem", background: "var(--brand-navy)", color: "#fff", border: "none", borderRadius: "8px", fontWeight: 600, cursor: "pointer", transition: "opacity 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.opacity = "0.9"} onMouseLeave={(e) => e.currentTarget.style.opacity = "1"}>
                Join General Room <ArrowRight size={16} />
              </button>
              {(role === "admin" || role === "instructor") && (
                <button onClick={() => {
                  const room = prompt("Enter a custom room name:");
                  if (room) handleJoin(`TomorrowSkills-${room.replace(/[^a-zA-Z0-9]/g, "")}`);
                }} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1.25rem", background: "rgba(201,150,90,0.15)", color: "var(--brand-navy)", border: "1px solid var(--brand-gold)", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }}>
                  Start Custom Room
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* External Google Meet Option */}
      <h3 style={{ fontSize: "1.1rem", fontWeight: 800, color: "var(--brand-navy)", marginBottom: "1rem", marginTop: "3rem" }}>Upcoming Scheduled Classes</h3>
      <div style={{ display: "grid", gap: "1rem" }}>
        {[
          { title: "AI Fundamentals: Neural Networks", time: "Today, 18:00 PM (GMT+2)", instructor: "Prof. Aisha Mensah", platform: "Google Meet", link: "https://meet.google.com/new" },
          { title: "Career Mentorship Session", time: "Tomorrow, 15:00 PM (GMT+2)", instructor: "David Chen", platform: "In-App", room: "TomorrowSkills-Mentorship" },
        ].map((session, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1.25rem", background: "#fff", border: "1px solid rgba(27,45,79,0.1)", borderRadius: "12px", transition: "border-color 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--brand-gold)"} onMouseLeave={(e) => e.currentTarget.style.borderColor = "rgba(27,45,79,0.1)"}>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <div style={{ width: "40px", height: "40px", background: "rgba(27,45,79,0.05)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--brand-navy)" }}>
                <Calendar size={18} />
              </div>
              <div>
                <h4 style={{ fontWeight: 700, color: "var(--brand-navy)", fontSize: "1rem", marginBottom: "0.2rem" }}>{session.title}</h4>
                <div style={{ display: "flex", gap: "1rem", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  <span>{session.time}</span>
                  <span>•</span>
                  <span><Users size={12} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.2rem" }} /> {session.instructor}</span>
                </div>
              </div>
            </div>
            {session.platform === "Google Meet" ? (
              <a href={session.link} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.6rem 1rem", background: "#fff", border: "1px solid var(--primary-border)", borderRadius: "6px", color: "var(--brand-navy)", fontSize: "0.85rem", fontWeight: 600, textDecoration: "none" }}>
                Join via Meet <ExternalLink size={14} />
              </a>
            ) : (
              <button onClick={() => handleJoin(session.room!)} style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.6rem 1rem", background: "var(--brand-navy)", border: "none", borderRadius: "6px", color: "#fff", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer" }}>
                Join Room <ArrowRight size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
