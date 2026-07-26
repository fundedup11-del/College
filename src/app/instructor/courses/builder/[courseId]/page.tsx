"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Video, GripVertical, Settings, Plus, BookOpen, Layers, CheckCircle, Sparkles, Loader2 } from "lucide-react";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";

export default function CourseBuilderPage({ params }: { params: { courseId: string } }) {
  const router = useRouter();
  const { courses } = useCourses();
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<any>(null);
  
  const [liveMeetLink, setLiveMeetLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // AI Quiz Generator State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTargetModule, setAiTargetModule] = useState<string | null>(null);
  const [aiTopic, setAiTopic] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);

  // Lesson Modal State
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [activeLevelId, setActiveLevelId] = useState<string | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState({ title: "", mins: 20, videoUrl: "", pdfUrl: "", imageUrl: "", content: "" });

  useEffect(() => {
    if (courses.length > 0) {
      const found = courses.find(c => c.id === params.courseId);
      if (found) {
        // Deep clone so we can mutate freely for drag and drop
        setCourse(JSON.parse(JSON.stringify(found)));
        setLiveMeetLink(found.liveMeetLink || "");
      }
      setLoading(false);
    }
  }, [courses, params.courseId]);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  // --- HTML5 Drag & Drop ---
  const [draggedItem, setDraggedItem] = useState<{ levelId: string, moduleId: string, lessonIdx: number } | null>(null);

  const handleDragStart = (levelId: string, moduleId: string, lessonIdx: number) => {
    setDraggedItem({ levelId, moduleId, lessonIdx });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Necessary to allow dropping
  };

  const handleDrop = (levelId: string, moduleId: string, targetIdx: number) => {
    if (!draggedItem) return;
    if (draggedItem.levelId !== levelId || draggedItem.moduleId !== moduleId) {
      showToast("Cross-module drag and drop coming soon!");
      setDraggedItem(null);
      return;
    }

    const c = { ...course };
    const level = c.levels.find((l: any) => l.id === levelId);
    if (!level) return;
    const modItem = level.modules.find((m: any) => m.id === moduleId);
    if (!modItem) return;

    const items = [...modItem.lessons];
    const [moved] = items.splice(draggedItem.lessonIdx, 1);
    items.splice(targetIdx, 0, moved);

    modItem.lessons = items;
    setCourse(c);
    setDraggedItem(null);
  };

  const handleAddModule = (levelId: string) => {
    const c = { ...course };
    const level = c.levels.find((l: any) => l.id === levelId);
    if (!level) return;
    const modCount = level.modules?.length || 0;
    // eslint-disable-next-line react-hooks/purity
    const newModule = {
      id: `m-${Date.now()}`,
      title: `Module ${modCount + 1}`,
      done: false,
      active: false,
      locked: true,
      lessons: [],
    };
    if (!level.modules) level.modules = [];
    level.modules.push(newModule);
    setCourse(c);
  };

  const handleAddLessonSubmit = () => {
    if (!activeLevelId || !activeModuleId) return;
    const c = { ...course };
    const level = c.levels.find((l: any) => l.id === activeLevelId);
    if (!level) return;
    const modItem = level.modules.find((m: any) => m.id === activeModuleId);
    if (!modItem) return;

    const newLesson = {
      id: `lsn-${Date.now()}`,
      title: lessonForm.title || "Untitled Lesson",
      mins: lessonForm.mins || 20,
      done: false,
      active: false,
      locked: false,
      videoUrl: lessonForm.videoUrl,
      pdfUrl: lessonForm.pdfUrl,
      imageUrl: lessonForm.imageUrl,
      content: lessonForm.content,
    };
    
    if (!modItem.lessons) modItem.lessons = [];
    modItem.lessons.push(newLesson);
    
    setCourse(c);
    setShowLessonModal(false);
    setLessonForm({ title: "", mins: 20, videoUrl: "", pdfUrl: "", imageUrl: "", content: "" });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Save live meet link
      await supabase.from("courses").update({ live_meet_link: liveMeetLink || null }).eq("id", course.id);

      // Save lesson order for each module, and upsert course_modules and lessons
      for (let lvlIdx = 0; lvlIdx < course.levels.length; lvlIdx++) {
        const level = course.levels[lvlIdx];
        for (let modIdx = 0; modIdx < level.modules.length; modIdx++) {
              const modItem = level.modules[modIdx];

              await supabase.from("course_modules").upsert({
                id: modItem.id,
                level_id: level.id,
                title: modItem.title,
                module_order: modIdx + 1,
                locked_by_default: modItem.locked || false
              });

              for (let i = 0; i < modItem.lessons.length; i++) {
                const lesson = modItem.lessons[i];
                await supabase.from("lessons").upsert({
                  id: lesson.id,
                  module_id: modItem.id,
                  title: lesson.title,
                  mins: lesson.mins,
                  video_url: lesson.videoUrl,
                  pdf_url: lesson.pdfUrl,
                  image_url: lesson.imageUrl,
                  content: lesson.content,
                  lesson_order: i + 1
                });
              }
            }
      }

      showToast("Changes saved successfully!");
    } catch (err: any) {
      showToast(err.message);
    }
    setSaving(false);
  };

  const handleGenerateQuiz = async () => {
    if (!aiTargetModule || !aiTopic.trim()) return;
    setAiGenerating(true);
    
    try {
      const res = await fetch("/api/ai/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId: aiTargetModule, topic: aiTopic, count: 5 }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate quiz");

      showToast("🪄 AI successfully generated the quiz!");
      setAiModalOpen(false);
      setAiTopic("");
      setAiTargetModule(null);
      // NOTE: Normally we would fetch the fresh course data here to show the new quiz.
      // For now, we rely on the toast to notify the user.
    } catch (err: any) {
      showToast(err.message);
    }
    setAiGenerating(false);
  };

  if (loading) return <div style={{ padding: "4rem", textAlign: "center" }}>Loading builder...</div>;
  if (!course) return <div style={{ padding: "4rem", textAlign: "center" }}>Course not found</div>;

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", paddingBottom: "4rem" }}>
      {toast && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "var(--text-main)", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 3000, fontWeight: 500, boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", borderBottom: "1px solid var(--primary-border)", paddingBottom: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <button onClick={() => router.back()} className="btn-ghost" style={{ padding: "0.5rem" }}><ArrowLeft size={20} /></button>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--text-main)", margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}><BookOpen size={24} color="var(--accent-electric)" /> Builder: {course.title}</h1>
            <p style={{ color: "var(--text-muted)", margin: 0, marginTop: "0.25rem" }}>Drag and drop to reorder curriculum, edit live links, and more.</p>
          </div>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1.5rem" }}>
          {saving ? <span className="animate-spin">⏳</span> : <Save size={18} />} {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "3fr 1fr", gap: "2rem" }}>
        
        {/* Main Curriculum Canvas */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {course.levels.map((level: any) => (
            <div key={level.id} style={{ background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)", overflow: "hidden", boxShadow: "0 4px 12px rgba(0,0,0,0.03)" }}>
              <div style={{ background: "rgba(0,0,0,0.02)", padding: "1rem 1.5rem", borderBottom: "1px solid var(--primary-border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Layers size={20} color="var(--accent-gold)" />
                  <h2 style={{ fontSize: "1.2rem", fontWeight: 800, margin: 0 }}>{level.name}</h2>
                </div>
                <button className="btn-primary btn-sm" onClick={() => handleAddModule(level.id)} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                  <Plus size={14} /> Add Module
                </button>
              </div>

              <div style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {level.modules.map((mod: any) => (
                  <div key={mod.id} style={{ border: "1px dashed var(--primary-border)", borderRadius: "8px", padding: "1rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                      <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>{mod.title}</h3>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button 
                          className="btn-outline btn-sm" 
                          style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#ec4899", borderColor: "rgba(236, 72, 153, 0.3)" }}
                          onClick={() => { setAiTargetModule(mod.id); setAiModalOpen(true); }}
                        >
                          <Sparkles size={14} /> AI Quiz
                        </button>
                        <button className="btn-outline btn-sm" onClick={() => { setActiveLevelId(level.id); setActiveModuleId(mod.id); setShowLessonModal(true); }} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                          <Plus size={14} /> Add Lesson
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                      {mod.lessons.map((lesson: any, idx: number) => (
                        <div 
                          key={lesson.id}
                          draggable
                          onDragStart={() => handleDragStart(level.id, mod.id, idx)}
                          onDragOver={handleDragOver}
                          onDrop={() => handleDrop(level.id, mod.id, idx)}
                          style={{ 
                            display: "flex", alignItems: "center", gap: "1rem", padding: "0.75rem 1rem", 
                            background: "#fff", border: "1px solid var(--primary-border)", borderRadius: "6px", 
                            cursor: "grab", opacity: draggedItem?.lessonIdx === idx && draggedItem.moduleId === mod.id ? 0.5 : 1,
                            boxShadow: "0 1px 3px rgba(0,0,0,0.05)", transition: "all 0.2s"
                          }}
                        >
                          <GripVertical size={16} color="var(--text-muted)" />
                          <div style={{ background: "rgba(30, 58, 138, 0.1)", padding: "0.4rem", borderRadius: "4px" }}>
                            <Video size={16} color="var(--accent-electric)" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-main)" }}>{lesson.title}</div>
                            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{lesson.mins} mins • {lesson.videoUrl ? "Video attached" : "Draft"}</div>
                          </div>
                          <button className="btn-ghost btn-sm" style={{ padding: "0.4rem" }}><Settings size={16} /></button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Settings Sidebar */}
        <div>
          <div style={{ background: "var(--primary-card)", borderRadius: "12px", border: "1px solid var(--primary-border)", padding: "1.5rem", position: "sticky", top: "2rem" }}>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 800, borderBottom: "1px solid var(--primary-border)", paddingBottom: "0.75rem", marginBottom: "1rem" }}>Course Settings</h3>
            
            <div className="form-group">
              <label className="form-label" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <Video size={16} color="#ef4444" /> Live Class Link (Google Meet / Zoom)
              </label>
              <input 
                type="url" 
                className="form-input" 
                placeholder="https://meet.google.com/abc-defg-hij" 
                value={liveMeetLink} 
                onChange={(e) => setLiveMeetLink(e.target.value)} 
              />
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>Students will see a &quot;Join Live Class&quot; button when this is filled.</p>
            </div>

            <div style={{ background: "rgba(34, 197, 94, 0.1)", borderRadius: "8px", padding: "1rem", marginTop: "1.5rem", border: "1px solid rgba(34, 197, 94, 0.2)" }}>
              <h4 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--accent-green)", margin: 0, display: "flex", alignItems: "center", gap: "0.35rem" }}><CheckCircle size={16} /> Best Practices</h4>
              <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.2rem", fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                <li>Keep lessons under 15 minutes</li>
                <li>Add a quiz at the end of every module</li>
                <li>Ensure live links are active before saving</li>
              </ul>
            </div>
          </div>
        </div>

      </div>

      {/* AI Quiz Modal */}
      {aiModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 4000 }}>
          <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "2rem", width: "100%", maxWidth: "450px", boxShadow: "0 20px 40px rgba(0,0,0,0.2)" }}>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 800, margin: "0 0 1rem 0", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Sparkles color="#ec4899" /> Generate Quiz with AI
            </h3>
            <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginBottom: "1.5rem", lineHeight: 1.5 }}>
              Enter the topic for this module, and our AI will instantly generate 5 high-quality, multiple-choice questions!
            </p>
            <div className="form-group" style={{ marginBottom: "1.5rem" }}>
              <label className="form-label">Quiz Topic</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g., React Hooks, Financial Accounting..." 
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ display: "flex", gap: "1rem" }}>
              <button 
                className="btn-ghost" 
                style={{ flex: 1, padding: "0.75rem", borderRadius: "8px", fontWeight: 600 }} 
                onClick={() => { setAiModalOpen(false); setAiTopic(""); }}
                disabled={aiGenerating}
              >
                Cancel
              </button>
              <button 
                className="btn-primary" 
                style={{ flex: 1, padding: "0.75rem", borderRadius: "8px", fontWeight: 700, background: "linear-gradient(135deg, #4f46e5, #ec4899)", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", border: "none" }}
                onClick={handleGenerateQuiz}
                disabled={aiGenerating || !aiTopic.trim()}
              >
                {aiGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                {aiGenerating ? "Generating..." : "Generate Magic"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson Creation Modal */}
      {showLessonModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 4000 }}>
          <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "2rem", width: "100%", maxWidth: "500px", boxShadow: "0 20px 40px rgba(0,0,0,0.2)" }}>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 800, margin: "0 0 1.5rem 0" }}>Add New Lesson</h3>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label className="form-label">Lesson Title</label>
              <input type="text" className="form-input" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} placeholder="e.g. Introduction" />
            </div>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label className="form-label">Duration (minutes)</label>
              <input type="number" className="form-input" value={lessonForm.mins} onChange={(e) => setLessonForm({ ...lessonForm, mins: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label className="form-label">Video URL (Optional)</label>
              <input type="text" className="form-input" value={lessonForm.videoUrl} onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })} placeholder="https://youtube.com/..." />
            </div>
            <div className="form-group" style={{ marginBottom: "1.5rem" }}>
              <label className="form-label">PDF URL (Optional)</label>
              <input type="text" className="form-input" value={lessonForm.pdfUrl} onChange={(e) => setLessonForm({ ...lessonForm, pdfUrl: e.target.value })} placeholder="https://..." />
            </div>
            <div style={{ display: "flex", gap: "1rem" }}>
              <button className="btn-ghost" style={{ flex: 1, padding: "0.75rem", borderRadius: "8px", fontWeight: 600 }} onClick={() => setShowLessonModal(false)}>Cancel</button>
              <button className="btn-primary" style={{ flex: 1, padding: "0.75rem", borderRadius: "8px", fontWeight: 700 }} onClick={handleAddLessonSubmit}>Add Lesson</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
