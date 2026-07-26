"use client";

/**
 * Lesson video player with resume + throttled progress persistence + auto-complete.
 *
 * - Seeks to the saved position when metadata loads.
 * - Persists position at most once every few seconds while playing.
 * - Marks the lesson complete once ~90% is watched (and on `ended`).
 * - Degrades gracefully when there is no video (renders pdf/image/content).
 *
 * Requirements: 2.1, 2.2, 2.3, 2.6
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  getLessonProgress,
  saveLessonProgress,
  meetsCompletionThreshold,
} from "@/lib/lessonProgress";
import Image from 'next/image';

export interface LessonVideoPlayerHandle {
  seekTo: (seconds: number) => void;
}

interface LessonVideoPlayerProps {
  lessonId: string;
  courseId?: string | null;
  videoUrl?: string | null;
  pdfUrl?: string | null;
  imageUrl?: string | null;
  content?: string | null;
  onComplete?: () => void;
  onProgress?: (pct: number) => void;
}

const SAVE_INTERVAL_MS = 5000;

const LessonVideoPlayer = forwardRef<LessonVideoPlayerHandle, LessonVideoPlayerProps>(
  function LessonVideoPlayer(
    { lessonId, courseId, videoUrl, pdfUrl, imageUrl, content, onComplete, onProgress },
    ref
  ) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const studentIdRef = useRef<string | null>(null);
  const lastSaveRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const [resumeAt, setResumeAt] = useState(0);

  useImperativeHandle(ref, () => ({
    seekTo: (seconds: number) => {
      const video = videoRef.current;
      if (video) {
        video.currentTime = seconds;
        void video.play().catch(() => {});
      }
    },
  }));

  // Resolve the signed-in user and any saved position once per lesson.
  useEffect(() => {
    let active = true;
    completedRef.current = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      studentIdRef.current = user.id;
      const prog = await getLessonProgress(supabase, user.id, lessonId);
      if (!active) return;
      completedRef.current = prog.completed;
      setResumeAt(prog.positionSeconds);
    })();
    return () => {
      active = false;
    };
  }, [lessonId]);

  const persist = useCallback(
    async (force = false) => {
      const video = videoRef.current;
      const studentId = studentIdRef.current;
      if (!video || !studentId || !video.duration) return;
      const now = Date.now();
      if (!force && now - lastSaveRef.current < SAVE_INTERVAL_MS) return;
      lastSaveRef.current = now;
      const becameComplete = await saveLessonProgress(supabase, {
        studentId,
        lessonId,
        courseId,
        positionSeconds: video.currentTime,
        durationSeconds: video.duration,
      });
      if (becameComplete && !completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    },
    [lessonId, courseId, onComplete]
  );

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video && resumeAt > 0 && resumeAt < video.duration) {
      video.currentTime = resumeAt;
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    if (onProgress && video.duration) {
      onProgress(Math.min(100, (video.currentTime / video.duration) * 100));
    }
    if (
      !completedRef.current &&
      meetsCompletionThreshold(video.currentTime, video.duration)
    ) {
      void persist(true);
    } else {
      void persist(false);
    }
  };

  // Persist once more on unmount.
  useEffect(() => {
    return () => {
      void persist(true);
    };
  }, [persist]);

  if (videoUrl) {
    return (
      <div style={{ width: "100%" }}>
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onPause={() => void persist(true)}
          onEnded={() => void persist(true)}
          style={{ width: "100%", borderRadius: "12px", background: "#000", aspectRatio: "16 / 9" }}
        />
      </div>
    );
  }

  // Graceful fallback when there is no video.
  return (
    <div style={{ width: "100%" }}>
      {imageUrl && (
        <Image src={imageUrl} alt="Lesson illustration" style={{ width: "100%", borderRadius: "12px" }} width={800} height={450} unoptimized />
      )}
      {pdfUrl && (
        <iframe
          src={pdfUrl}
          title="Lesson PDF"
          style={{ width: "100%", height: "70vh", border: "1px solid var(--primary-border)", borderRadius: "12px", marginTop: imageUrl ? "1rem" : 0 }}
        />
      )}
      {content && (
        <div
          style={{ background: "#fff", marginTop: imageUrl || pdfUrl ? "1rem" : 0, padding: "2rem 2.25rem", borderRadius: "12px", border: "1px solid var(--primary-border)" }}
        >
          <div className="lessonRichContent" style={{ maxWidth: "760px", margin: "0 auto" }} dangerouslySetInnerHTML={{ __html: content }} />
        </div>
      )}
      {!imageUrl && !pdfUrl && !content && (
        <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-muted)", border: "1px dashed var(--primary-border)", borderRadius: "12px" }}>
          No media for this lesson yet.
        </div>
      )}
    </div>
  );
});

export default LessonVideoPlayer;
