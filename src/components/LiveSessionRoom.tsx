"use client";

import React, { useState } from "react";
import { JitsiMeeting } from "@jitsi/react-sdk";
import { Loader2 } from "lucide-react";

interface LiveSessionRoomProps {
  roomName: string;
  userName: string;
  userEmail?: string;
  isInstructor?: boolean;
  onReadyToClose?: () => void;
}

export default function LiveSessionRoom({
  roomName,
  userName,
  userEmail,
  isInstructor = false,
  onReadyToClose,
}: LiveSessionRoomProps) {
  const [loading, setLoading] = useState(true);

  // Clean room name to remove spaces and special characters for a valid URL slug
  const cleanRoomName = `TomorrowSkills-${roomName.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "600px", borderRadius: "12px", overflow: "hidden", background: "#111" }}>
      {loading && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "var(--text-main)", zIndex: 10 }}>
          <Loader2 size={48} className="animate-spin" style={{ color: "var(--accent-electric)", marginBottom: "1rem" }} />
          <p>Starting Live Session...</p>
        </div>
      )}
      <JitsiMeeting
        domain="meet.jit.si"
        roomName={cleanRoomName}
        configOverwrite={{
          startWithAudioMuted: true,
          disableModeratorIndicator: true,
          startScreenSharing: true,
          enableEmailInStats: false,
          prejoinPageEnabled: false, // Skip prejoin page to jump right in
        }}
        interfaceConfigOverwrite={{
          DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
          SHOW_JITSI_WATERMARK: false,
          SHOW_BRAND_WATERMARK: false,
          SHOW_POWERED_BY: false,
          DEFAULT_BACKGROUND: "#111",
        }}
        userInfo={{
          displayName: userName,
          email: userEmail || "",
        }}
        onApiReady={(externalApi) => {
          setLoading(false);
          // If instructor, grant them moderator privileges implicitly by joining first,
          // but Jitsi meet.jit.si assigns moderator to the first person who joins.
          // Add event listener to handle when user hangs up
          externalApi.addListener("videoConferenceLeft", () => {
            if (onReadyToClose) onReadyToClose();
          });
        }}
        getIFrameRef={(iframeRef) => {
          iframeRef.style.height = "100%";
          iframeRef.style.width = "100%";
          iframeRef.style.border = "none";
        }}
      />
    </div>
  );
}
