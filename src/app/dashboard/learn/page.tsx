"use client";

import React, { useState, useEffect } from "react";
import styles from "./learn.module.css";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
// note: auth client helper import removed (not exported in this environment)
import LiveSessionRoom from "@/components/LiveSessionRoom";
import { useCourses } from "@/context/CourseContext";
import { Lesson, Quiz, QuizResult } from "@/context/initialCourses";
import QuizEngine from "./QuizEngine";
import LessonVideoPlayer, { type LessonVideoPlayerHandle } from "@/components/LessonVideoPlayer";
import TranscriptPanel from "@/components/TranscriptPanel";
import { Signal, Lock, Package, CheckCircle, PlayCircle, PauseCircle, FileText, Play, User, Clock, Star, FileCheck, Bookmark, BookmarkCheck } from "lucide-react";

import { useRouter } from "next/navigation";

export default function LearnPage() {
  const router = useRouter();
  const { courses, activeCourseId, updateLessonProgress, enrolledCourseIds, loading } = useCourses();
  const playerRef = React.useRef<LessonVideoPlayerHandle>(null);
  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];
  const [userProfile, setUserProfile] = useState<any>(null);

  // Flatten all lessons across all levels & modules for navigation
  const allLessons: { levelId: string; moduleId: string; lesson: Lesson }[] = [];
  activeCourse?.levels?.forEach((lvl) => {
    lvl.modules?.forEach((mod) => {
      mod.lessons?.forEach((lsn) => {
        allLessons.push({ levelId: lvl.id, moduleId: mod.id, lesson: lsn });
      });
    });
  });

  const [currentLessonItem, setCurrentLessonItem] = useState(allLessons[0] || null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [activeQuiz, setActiveQuiz] = useState<{ quiz: Quiz; moduleId: string; levelId: string; existingResult?: any } | null>(null);
  const [showLiveSession, setShowLiveSession] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [watchPct, setWatchPct] = useState(0);
  const { saveQuizResult } = useCourses();

  // Load the user's bookmarked lesson ids once.
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: bookmarks }, { data: profile }] = await Promise.all([
        supabase.from("lesson_bookmarks").select("lesson_id").eq("user_id", user.id),
        supabase.from("profiles").select("*").eq("id", user.id).single()
      ]);
      setBookmarkedIds(new Set((bookmarks || []).map((b: { lesson_id: string }) => b.lesson_id)));
      if (profile) setUserProfile(profile);
    })();
  }, []);

  // Reset the live watch bar when switching lessons (completed = full).
  useEffect(() => {
    Promise.resolve().then(() => setWatchPct(currentLessonItem?.lesson.done ? 100 : 0));
  }, [currentLessonItem?.lesson.id, currentLessonItem?.lesson.done]);

  const toggleBookmark = async () => {
    const lessonId = currentLessonItem?.lesson.id;
    if (!lessonId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const isOn = bookmarkedIds.has(lessonId);
    const next = new Set(bookmarkedIds);
    if (isOn) {
      next.delete(lessonId);
      setBookmarkedIds(next);
      await supabase.from("lesson_bookmarks").delete().eq("user_id", user.id).eq("lesson_id", lessonId);
    } else {
      next.add(lessonId);
      setBookmarkedIds(next);
      await supabase.from("lesson_bookmarks").upsert(
        { user_id: user.id, lesson_id: lessonId, course_id: activeCourse?.id, lesson_title: currentLessonItem?.lesson.title },
        { onConflict: "user_id, lesson_id" }
      );
    }
  };

  // Find current lesson index for prev/next
  const currentIndex = allLessons.findIndex(l => l.lesson.id === currentLessonItem?.lesson.id);
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;

  const goToLesson = (item: typeof allLessons[0]) => {
    setActiveQuiz(null);
    setCurrentLessonItem(item);
  };

  if (!activeCourse) {
    return <div className={styles.page}>No course selected.</div>;
  }

  const isEnrolled = enrolledCourseIds.includes(activeCourse.id);
  
  if (!loading && !isEnrolled) {
    return (
      <div className={styles.page} style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <div style={{ textAlign: "center", background: "var(--primary-card)", padding: "4rem 2rem", borderRadius: "16px", border: "1px solid var(--primary-border)", maxWidth: "500px", width: "100%" }}>
          <Lock size={64} color="var(--text-muted)" style={{ margin: "0 auto 1.5rem" }} />
          <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "1rem" }}>Course Locked</h1>
          <p style={{ color: "var(--text-secondary)", marginBottom: "2rem", fontSize: "1.1rem" }}>
            You must be enrolled in <strong>{activeCourse.title}</strong> to access the curriculum and video player.
          </p>
          <button className="btn-primary" onClick={() => router.push(`/catalog/${activeCourse.id}`)} style={{ padding: "1rem 2rem", fontSize: "1.1rem" }}>
            Unlock with T-Coins
          </button>
        </div>
      </div>
    );
  }

  const currentLesson = currentLessonItem?.lesson;

  const handleToggleDone = () => {
    if (!currentLessonItem) return;
    const nextState = !currentLessonItem.lesson.done;
    updateLessonProgress(activeCourse.id, currentLessonItem.levelId, currentLessonItem.moduleId, currentLessonItem.lesson.id, nextState);
    // update local state
    setCurrentLessonItem({
      ...currentLessonItem,
      lesson: { ...currentLessonItem.lesson, done: nextState },
    });
  };

  // Calculate overall course progress
  const completedLessonsCount = allLessons.filter((l) => l.lesson.done).length;
  const progressPercent = allLessons.length > 0 ? Math.round((completedLessonsCount / allLessons.length) * 100) : 0;

  return (
    <div className={styles.page}>
      {/* Breadcrumb */}
      <div className={styles.breadcrumb}>
        <Link href="/dashboard">Dashboard</Link>
        <span>›</span>
        <Link href="/dashboard/courses">Courses</Link>
        <span>›</span>
        <span>{activeCourse.title}</span>
      </div>

      <div className={styles.layout}>
        {/* Main Media Area */}
        <div className={styles.main}>
          {showLiveSession ? (
            <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "1.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ margin: 0, fontSize: "1.5rem", color: "var(--text-main)" }}>Live Session</h2>
                <button className="btn-outline btn-sm" onClick={() => setShowLiveSession(false)}>Leave Session</button>
              </div>
              <LiveSessionRoom
                roomName={`course-${activeCourse.id}`}
                userName={userProfile?.full_name || "Student"}
                userEmail={userProfile?.email}
                onReadyToClose={() => setShowLiveSession(false)}
              />
            </div>
          ) : activeQuiz ? (
            <div style={{ background: "var(--primary-card)", borderRadius: "8px", padding: "1.5rem" }}>
              <QuizEngine
                quiz={activeQuiz.quiz}
                moduleId={activeQuiz.moduleId}
                existingResult={activeQuiz.existingResult}
                onComplete={(result) => saveQuizResult(activeCourse.id, activeQuiz.levelId, activeQuiz.moduleId, result)}
                onClose={() => setActiveQuiz(null)}
              />
            </div>
          ) : (
          <>
            {activeCourse.liveMeetLink && (
              <div style={{ background: "var(--accent-electric)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "12px", marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 8px 24px rgba(30,58,138,0.4)" }}>
                <div>
                  <h3 style={{ fontWeight: 800, display: "flex", alignItems: "center", gap: "0.5rem", margin: 0 }}><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }}></span> Live Class Available</h3>
                  <p style={{ fontSize: "0.9rem", opacity: 0.9, margin: 0, marginTop: "0.25rem" }}>Your instructor has provided a live meeting link for this course.</p>
                </div>
                <button onClick={() => setShowLiveSession(true)} style={{ background: "#fff", color: "var(--accent-electric)", padding: "0.75rem 1.5rem", borderRadius: "8px", fontWeight: 700, border: "none", cursor: "pointer" }}>Join Live Session</button>
              </div>
            )}
            <div className={styles.videoWrap}>
            {currentLesson ? (
              <LessonVideoPlayer
                ref={playerRef}
                key={currentLesson.id}
                lessonId={currentLesson.id}
                courseId={activeCourse.id}
                videoUrl={currentLesson.videoUrl}
                pdfUrl={currentLesson.pdfUrl}
                imageUrl={currentLesson.imageUrl}
                content={currentLesson.content}
                onProgress={(pct) => setWatchPct(pct)}
                onComplete={() => {
                  if (currentLessonItem && !currentLessonItem.lesson.done) {
                    updateLessonProgress(activeCourse.id, currentLessonItem.levelId, currentLessonItem.moduleId, currentLessonItem.lesson.id, true);
                    setCurrentLessonItem({ ...currentLessonItem, lesson: { ...currentLessonItem.lesson, done: true } });
                  }
                }}
              />
            ) : (
              <div className={styles.videoPlaceholder}>
                <div className={styles.videoPlay}><Play size={48} /></div>
                <p className={styles.videoTitle}>Select a lesson from the curriculum</p>
                <p className={styles.videoInstructor} style={{ display: "flex", alignItems: "center", gap: "0.5rem", justifyContent: "center" }}><User size={16} /> {activeCourse.instructor}</p>
              </div>
            )}

            {currentLesson?.transcript && (
              <div style={{ marginTop: "1rem" }}>
                <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text-main)", marginBottom: "0.5rem" }}>Transcript</h3>
                <TranscriptPanel
                  transcript={currentLesson.transcript}
                  onSeek={(s) => playerRef.current?.seekTo(s)}
                />
              </div>
            )}

            <div className={styles.videoControls}>
              <div className={styles.videoProgress}>
                <div className={styles.videoProgressFill} style={{ width: `${currentLesson?.done ? 100 : Math.round(watchPct)}%` }}></div>
              </div>
              <div className={styles.videoMeta}>
                <span>Status: {currentLesson?.done ? "✅ Completed" : watchPct > 0 ? `▶ ${Math.round(watchPct)}% watched` : "⏳ Not started"}</span>
                <div className={styles.videoActions}>
                  {prevLesson && (
                    <button className="btn-ghost btn-sm" onClick={() => goToLesson(prevLesson)} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      ← Previous
                    </button>
                  )}
                  <button className="btn-primary btn-sm" onClick={handleToggleDone} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    {currentLesson?.done ? "Mark Incomplete" : <><CheckCircle size={16} /> Mark as Complete</>}
                  </button>
                  {nextLesson && (
                    <button className="btn-primary btn-sm" onClick={() => { if (!currentLesson?.done) handleToggleDone(); goToLesson(nextLesson); }} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--accent-green)" }}>
                      Next Lesson →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Lesson Info */}
          <div className={styles.lessonInfo}>
            <div className={styles.lessonInfoTop}>
              <div>
                <span className="badge badge-blue">{activeCourse.code} · Curriculum</span>
                <h1 className={styles.lessonTitle}>{currentLesson?.title || activeCourse.title}</h1>
                <p className={styles.lessonInstructor} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><User size={16} /> {activeCourse.instructor} · <Clock size={16} /> {currentLesson?.mins || 25} min · <Star size={16} color="var(--accent-gold)" /> {activeCourse.rating}</p>
              </div>
              <div className={styles.lessonActions}>
                {activeCourse.pdfSyllabus && (
                  <a href={activeCourse.pdfSyllabus} target="_blank" rel="noreferrer" className="btn-outline btn-sm" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><FileText size={16} /> View Course PDF</a>
                )}
                <button className="btn-ghost btn-sm" onClick={toggleBookmark} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  {currentLessonItem && bookmarkedIds.has(currentLessonItem.lesson.id)
                    ? <><BookmarkCheck size={16} color="var(--accent-gold)" /> Saved</>
                    : <><Bookmark size={16} /> Bookmark</>}
                </button>
              </div>
            </div>

            <div className={styles.tabs}>
              {["Overview", "Resources", "Discussion", "Transcript"].map((t) => (
                <button key={t} className={`${styles.tab} ${activeTab === t ? styles.tabActive : ""}`} onClick={() => setActiveTab(t)}>{t}</button>
              ))}
            </div>

            <div className={styles.overview}>
              {activeTab === "Overview" && (
                <div>
                  <h3>About This Lesson</h3>
                  {currentLesson?.content && currentLesson.content.length > 20 && !currentLesson.content.toLowerCase().includes("learning text") ? (
                    <div className="lessonRichContent" style={{ lineHeight: 1.7 }} dangerouslySetInnerHTML={{ __html: currentLesson.content }} />
                  ) : (
                    <div>
                      <p style={{ color: "var(--text-main)", lineHeight: 1.7, marginBottom: "1rem" }}>{(activeCourse as any).description}</p>
                      <p style={{ color: "var(--text-muted)" }}>This lesson doesn&apos;t have specific written notes yet. Use the video and resources above, then mark it complete to continue.</p>
                    </div>
                  )}
                </div>
              )}
              {activeTab === "Resources" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h3>Downloadable Course Materials</h3>
                  {activeCourse.pdfSyllabus && (
                    <a href={activeCourse.pdfSyllabus} target="_blank" rel="noreferrer" className="badge badge-purple" style={{ padding: "0.75rem 1rem", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                      <FileText size={16} /> Official Course PDF Syllabus (Click to download)
                    </a>
                  )}
                  {currentLesson?.pdfUrl && (
                    <a href={currentLesson.pdfUrl} target="_blank" rel="noreferrer" className="badge badge-blue" style={{ padding: "0.75rem 1rem", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                      <FileText size={16} /> Lesson Slide Deck & Notes PDF
                    </a>
                  )}
                </div>
              )}
              {activeTab === "Discussion" && (
                <div style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-secondary)" }}>
                  <p style={{ marginBottom: "1rem" }}>Discuss this lesson with your fellow students in the Community channel.</p>
                  <Link href="/dashboard/community" className="btn-outline btn-sm">Open Community Chat →</Link>
                </div>
              )}
              {activeTab === "Transcript" && (
                <div style={{ color: "var(--text-secondary)", lineHeight: 1.8, fontSize: "0.95rem" }}>
                  {currentLesson?.transcript ? (
                    <p style={{ whiteSpace: "pre-wrap" }}>{currentLesson.transcript}</p>
                  ) : (
                    <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                      <FileText size={32} style={{ opacity: 0.3, marginBottom: "0.5rem" }} />
                      <p>No transcript has been added for this lesson yet.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          </>
          )}
        </div>

        {/* Curriculum Sidebar */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <h3>Course Curriculum</h3>
            <span className={styles.sidebarProgress}>{progressPercent}% Complete</span>
          </div>
          <div className={styles.curriculum}>
            {activeCourse.levels?.map((lvl) => (
              <div key={lvl.id} style={{ borderBottom: "1px solid rgba(0,0,0,0.06)", padding: "0.5rem 0" }}>
                <div style={{ padding: "0.75rem 1.25rem", fontSize: "0.9rem", fontWeight: 800, color: "var(--accent-gold)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Signal size={16} /> {lvl.name}
                </div>
                {lvl.modules?.map((mod) => (
                  <div key={mod.id} className={styles.mod} style={{ opacity: mod.locked ? 0.6 : 1 }}>
                    <div className={styles.modHeader} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span>{mod.locked ? <Lock size={16} /> : <Package size={16} />}</span>
                      <span className={styles.modTitle}>{mod.title}</span>
                    </div>
                    <div className={styles.modLessons} style={{ pointerEvents: mod.locked ? "none" : "auto" }}>
                      {mod.lessons?.map((lsn) => {
                        const isCurrent = currentLesson?.id === lsn.id && !activeQuiz;
                        return (
                          <button
                            key={lsn.id}
                            className={`${styles.lesson} ${isCurrent ? styles.lessonActive : ""} ${lsn.done ? styles.lessonDone : ""}`}
                            disabled={lsn.locked}
                            title={lsn.locked ? "Complete the previous lesson to unlock this one." : undefined}
                            onClick={() => { if (lsn.locked) return; setActiveQuiz(null); setCurrentLessonItem({ levelId: lvl.id, moduleId: mod.id, lesson: lsn }); }}
                            style={{ display: "flex", alignItems: "center", gap: "0.5rem", opacity: lsn.locked ? 0.55 : 1, cursor: lsn.locked ? "not-allowed" : "pointer" }}
                          >
                            <span style={{ display: "flex", alignItems: "center" }}>{lsn.locked ? <Lock size={16} color="var(--text-muted)" /> : lsn.done ? <CheckCircle size={16} color="var(--accent-green)" /> : isCurrent ? <PlayCircle size={16} color="var(--accent-electric)" /> : <PauseCircle size={16} color="var(--text-muted)" />}</span>
                            <span className={styles.lessonName}>{lsn.title}</span>
                            {bookmarkedIds.has(lsn.id) && <BookmarkCheck size={12} color="var(--accent-gold)" style={{ flexShrink: 0 }} />}
                            <span className={styles.lessonMins}>{lsn.mins}m</span>
                          </button>
                        );
                      })}
                      {mod.quiz && (
                        <button className={`${styles.lesson} ${activeQuiz?.quiz.id === mod.quiz.id ? styles.lessonActive : ""} ${mod.quizResult?.passed ? styles.lessonDone : ""}`}
                                onClick={() => setActiveQuiz({ quiz: mod.quiz!, moduleId: mod.id, levelId: lvl.id, existingResult: mod.quizResult })}
                              style={{ marginTop: "0.25rem", borderTop: "1px dashed rgba(0,0,0,0.1)", paddingTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span style={{ display: "flex", alignItems: "center" }}>{mod.quizResult?.passed ? <CheckCircle size={16} color="var(--accent-green)" /> : <FileCheck size={16} color="var(--text-muted)" />}</span>
                        <span className={styles.lessonName}>{mod.quiz.title}</span>
                          <span className={styles.lessonMins}>Quiz</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
