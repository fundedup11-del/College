"use client";
/* eslint-disable jsx-a11y/alt-text */

import React, { useState } from "react";
import styles from "./admin.module.css";
import { useCourses } from "@/context/CourseContext";
import { supabase } from "@/lib/supabase";
import RichTextEditor from "@/components/RichTextEditor";
import { Crown, Sparkles, Signal, Users, Star, Edit, Trash2, Image, FileText, Plus, Wrench, Trophy, Package, Play, Video, HelpCircle, ClipboardList, ClipboardCheck, Save, X, Zap, CheckCircle } from "lucide-react";
import {
  Course,
  CourseLevel,
  CourseModule,
  Lesson,
  Quiz,
  Assignment,
  Project,
  Exam,
  Certification,
} from "@/context/initialCourses";

const COVER_PRESETS = [
  "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1509228468518-180dd4864904?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1200&auto=format&fit=crop",
];

const LESSON_IMG_PRESETS = [
  "https://images.unsplash.com/photo-1507146426996-ef05306b995a?w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop",
];

export default function CourseAdminPage() {
  const { courses, addCourse, updateCourse, deleteCourse } = useCourses();
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [activeTab, setActiveTab] = useState<"details" | "levels" | "media">("details");

  // State for creating new sub-items inside levels
  const [activeLevelId, setActiveLevelId] = useState<string | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);

  // Modals for creating items
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showExamModal, setShowExamModal] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);

  // Temporary form states for modals
  const [lessonForm, setLessonForm] = useState<Partial<Lesson>>({ title: "", mins: 20, videoUrl: "", pdfUrl: "", imageUrl: "", content: "" });
  const [quizForm, setQuizForm] = useState<Partial<Quiz>>({ title: "", mins: 15, questions: [] });
  const [quizQuestionForm, setQuizQuestionForm] = useState({ question: "", options: ["", "", "", ""], correctAnswer: 0 });
  const [assignmentForm, setAssignmentForm] = useState<Partial<Assignment>>({ title: "", due: "Jun 30, 2026", timeEst: "3 hours", instructions: "", status: "pending" });
  const [projectForm, setProjectForm] = useState<Partial<Project>>({ title: "", description: "", due: "Jun 30, 2026", timeEst: "8 hours", difficulty: "Intermediate", techStack: [], deliverables: [], status: "not_started" });
  const [projectTechInput, setProjectTechInput] = useState("");
  const [projectDeliverableInput, setProjectDeliverableInput] = useState("");
  const [examForm, setExamForm] = useState<Partial<Exam>>({ title: "", duration: 60, questionsCount: 40, passingScore: 80, date: "Jun 25, 2026", status: "upcoming", attempts: 3, attemptsUsed: 0 });
  const [certForm, setCertForm] = useState<Partial<Certification>>({ title: "", requirement: "Pass all exams", issued: false, icon: "Trophy", color: "var(--accent-gold)" });
  const [toast, setToast] = useState<string | null>(null);
  const [examQuestions, setExamQuestions] = useState<Array<{ id: string; question: string; options: string[]; correctAnswer: number }>>([]);
  const [examQForm, setExamQForm] = useState({ question: "", options: ["", "", "", ""], correctAnswer: 0 });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const handleCreateNewCourse = () => {
    const id = `TC-${Date.now().toString().slice(-4)}`;
    const newCourse: Course = {
      id,
      code: id,
      title: "",
      subtitle: "",
      price: "",
      duration: "",
      lessonsCount: 0,
      icon: "BookOpen",
      color: "var(--accent-electric)",
      coverImage: "",
      enrolled: 0,
      rating: 0.0,
      instructor: "",
      levels: [
        {
          id: `l1-${id}`,
          name: "Level 1",
          description: "Introductory level",
          modules: [],
          assignments: [],
          projects: [],
          exams: [],
        },
      ],
    };
    addCourse(newCourse);
    setEditingCourse(newCourse);
    setActiveTab("details");
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveCourse = async () => {
    if (editingCourse) {
      setIsSaving(true);
      try {
        // 1. Update local context
        updateCourse(editingCourse);

        // 2. Upsert Course Metadata
        const { error: courseError } = await supabase
          .from('courses')
          .upsert({
            id: editingCourse.id,
            code: editingCourse.code,
            title: editingCourse.title,
            subtitle: editingCourse.subtitle,
            price: editingCourse.price,
            coin_cost: editingCourse.coinCost ?? 0,
            duration: editingCourse.duration,
            icon: editingCourse.icon,
            color: editingCourse.color,
            cover_image: editingCourse.coverImage,
            enrolled: editingCourse.enrolled,
            rating: editingCourse.rating,
            instructor: editingCourse.instructor
          });
        if (courseError) throw courseError;

        // 3. Upsert Relational Data
        for (let i = 0; i < editingCourse.levels.length; i++) {
          const level = editingCourse.levels[i];
          
          // Upsert Level
          await supabase.from('course_levels').upsert({
            id: level.id,
            course_id: editingCourse.id,
            name: level.name,
            description: level.description,
            level_order: i + 1,
            locked_by_default: i > 0
          });

          // Certifications
          if (level.certification) {
            await supabase.from('course_certifications').upsert({
              id: level.certification.id,
              level_id: level.id,
              title: level.certification.title,
              requirement: level.certification.requirement,
              icon: level.certification.icon,
              color: level.certification.color
            });
          }

          // Assignments
          if (level.assignments) {
            for (const a of level.assignments) {
              await supabase.from('assignments').upsert({
                id: a.id,
                level_id: level.id,
                title: a.title,
                type: a.type,
                due: a.due,
                time_est: a.timeEst,
                instructions: a.instructions
              });
            }
          }

          // Projects (saved as assignments of type 'typed_project')
          if (level.projects) {
            for (const p of level.projects) {
              await supabase.from('assignments').upsert({
                id: p.id,
                level_id: level.id,
                title: p.title,
                type: 'typed_project',
                due: p.due,
                time_est: p.timeEst,
                instructions: p.description,
                rubric_json: { difficulty: p.difficulty, techStack: p.techStack, deliverables: p.deliverables }
              });
            }
          }

          // Exams
          if (level.exams) {
            for (const e of level.exams) {
              await supabase.from('exams').upsert({
                id: e.id,
                level_id: level.id,
                title: e.title,
                duration_mins: e.duration,
                questions_count: (e as any).questions?.length || e.questionsCount,
                passing_score: e.passingScore,
                date_str: e.date,
                attempts_allowed: e.attempts
              });

              // Exam questions
              const eqs = (e as any).questions as Array<{ id: string; type?: string; question: string; options: string[]; correctAnswer: number }> | undefined;
              if (eqs) {
                for (let q = 0; q < eqs.length; q++) {
                  const eq = eqs[q];
                  await supabase.from('exam_questions').upsert({
                    id: eq.id,
                    exam_id: e.id,
                    type: eq.type || 'multiple_choice',
                    question: eq.question,
                    options_json: eq.options,
                    correct_answer_idx: eq.correctAnswer,
                    question_order: q + 1
                  });
                }
              }
            }
          }

          // Modules
          for (let j = 0; j < level.modules.length; j++) {
            const mod = level.modules[j];
            await supabase.from('course_modules').upsert({
              id: mod.id,
              level_id: level.id,
              title: mod.title,
              module_order: j + 1,
              locked_by_default: false
            });

            // Lessons
            if (mod.lessons) {
              for (let k = 0; k < mod.lessons.length; k++) {
                const lsn = mod.lessons[k];
                await supabase.from('lessons').upsert({
                  id: lsn.id,
                  module_id: mod.id,
                  title: lsn.title,
                  mins: lsn.mins,
                  video_url: lsn.videoUrl,
                  pdf_url: lsn.pdfUrl,
                  image_url: lsn.imageUrl,
                  content: lsn.content,
                  lesson_order: k + 1
                });
              }
            }

            // Quizzes
            if (mod.quiz) {
              await supabase.from('quizzes').upsert({
                id: mod.quiz.id,
                module_id: mod.id,
                title: mod.quiz.title,
                mins: mod.quiz.mins,
                passing_score: mod.quiz.passingScore
              });

              if (mod.quiz.questions) {
                for (let q = 0; q < mod.quiz.questions.length; q++) {
                  const qq = mod.quiz.questions[q];
                  await supabase.from('quiz_questions').upsert({
                    id: qq.id,
                    quiz_id: mod.quiz.id,
                    type: qq.type,
                    question: qq.question,
                    options_json: qq.options,
                    correct_answer_idx: qq.correctAnswer,
                    question_order: q + 1
                  });
                }
              }
            }
          }
        }

        showToast(`"${editingCourse.title}" saved and synced to database!`);
      } catch (err: any) {
        console.error("Supabase Error:", err);
        showToast(`Saved locally. DB sync failed: ${err.message}`);
      } finally {
        setIsSaving(false);
        setEditingCourse(null);
      }
    }
  };

  const handleAddLevel = () => {
    if (!editingCourse) return;
    const nextLevelNum = editingCourse.levels.length + 1;
    const newLevel: CourseLevel = {
      id: `l${nextLevelNum}-${Date.now()}`,
      name: `Level ${nextLevelNum}`,
      description: "",
      modules: [],
      assignments: [],
      projects: [],
      exams: [],
    };
    setEditingCourse({
      ...editingCourse,
      levels: [...editingCourse.levels, newLevel],
    });
  };

  const handleAddModule = (levelId: string) => {
    if (!editingCourse) return;
    const level = editingCourse.levels.find(l => l.id === levelId);
    const modCount = level?.modules?.length || 0;
    
    const newModule: CourseModule = {
      id: `m-${Date.now()}`,
      title: `Module ${modCount + 1}`,
      done: false,
      active: false,
      locked: true,
      lessons: [],
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === levelId) {
        return { ...l, modules: [...l.modules, newModule] };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
  };

  const handleDeleteLesson = (levelId: string, moduleId: string, lessonId: string) => {
    if (!editingCourse) return;
    const updatedLevels = editingCourse.levels.map(l => {
      if (l.id !== levelId) return l;
      return { ...l, modules: l.modules.map(m => {
        if (m.id !== moduleId) return m;
        return { ...m, lessons: m.lessons.filter(ls => ls.id !== lessonId) };
      })};
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    showToast("Lesson removed.");
  };

  const handleDeleteModule = (levelId: string, moduleId: string) => {
    if (!editingCourse) return;
    const updatedLevels = editingCourse.levels.map(l => {
      if (l.id !== levelId) return l;
      return { ...l, modules: l.modules.filter(m => m.id !== moduleId) };
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    showToast("Module removed.");
  };

  // Upload an image asset to storage and return its public URL (data-URL fallback).
  const uploadAsset = async (file: File): Promise<string | null> => {
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `images/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("course_assets").upload(path, file, { upsert: true });
      if (error) {
        return await new Promise<string | null>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === "string" ? r.result : null);
          r.onerror = () => resolve(null);
          r.readAsDataURL(file);
        });
      }
      return supabase.storage.from("course_assets").getPublicUrl(path).data.publicUrl;
    } catch {
      return null;
    }
  };

  const handleSimulateUpload = async (type: "cover" | "pdf" | "image", file: File, callback: (url: string) => void) => {
    try {
      showToast(`Uploading ${file.name}...`);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${type}s/${fileName}`;
      
      const { error: uploadError } = await supabase.storage.from('course_assets').upload(filePath, file);
      
      if (uploadError) {
        // Fallback to Data URL if bucket doesn't exist to prevent breaking the flow
        console.warn("Storage upload failed, falling back to DataURL", uploadError);
        const reader = new FileReader();
        reader.onload = (e) => {
          if (e.target && typeof e.target.result === "string") callback(e.target.result);
        };
        reader.readAsDataURL(file);
        return;
      }
      
      const { data } = supabase.storage.from('course_assets').getPublicUrl(filePath);
      callback(data.publicUrl);
      showToast('Upload successful!');
    } catch (err: any) {
      console.error(err);
      showToast(`Upload error: ${err.message}`);
    }
  };

  const handleAddLessonSubmit = () => {
    if (!editingCourse || !activeLevelId || !activeModuleId) return;
    const newLesson: Lesson = {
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
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        const modules = l.modules.map((m) => {
          if (m.id === activeModuleId) {
            return { ...m, lessons: [...m.lessons, newLesson] };
          }
          return m;
        });
        return { ...l, modules };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowLessonModal(false);
    setLessonForm({ title: "", mins: 20, videoUrl: "", pdfUrl: "", imageUrl: "", content: "" });
  };

  const handleAddQuizSubmit = () => {
    if (!editingCourse || !activeLevelId || !activeModuleId) return;
    const newQuiz: Quiz = {
      id: `q-${Date.now()}`,
      title: quizForm.title || "Assessment Quiz",
      mins: quizForm.mins || 15,
      passingScore: 80,
      questions: quizForm.questions || [],
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        const modules = l.modules.map((m) => {
          if (m.id === activeModuleId) {
            return { ...m, quiz: newQuiz };
          }
          return m;
        });
        return { ...l, modules };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowQuizModal(false);
    setQuizForm({ title: "", mins: 15, questions: [] });
  };

  const handleAddAssignmentSubmit = () => {
    if (!editingCourse || !activeLevelId) return;
    const newAssignment: Assignment = {
      id: `a-${Date.now()}`,
      title: assignmentForm.title || "New Assignment",
      type: "typed_project",
      due: assignmentForm.due || "",
      timeEst: assignmentForm.timeEst || "",
      instructions: assignmentForm.instructions || "",
      status: "pending",
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        return { ...l, assignments: [...l.assignments, newAssignment] };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowAssignmentModal(false);
    setAssignmentForm({ title: "", due: "", timeEst: "", instructions: "", status: "pending" });
  };

  const handleAddProjectSubmit = () => {
    if (!editingCourse || !activeLevelId) return;
    const newProject: Project = {
      id: `proj-${Date.now()}`,
      title: projectForm.title || "New Project",
      description: projectForm.description || "",
      due: projectForm.due || "",
      timeEst: projectForm.timeEst || "",
      difficulty: projectForm.difficulty || "Beginner",
      techStack: projectForm.techStack || [],
      deliverables: projectForm.deliverables || [],
      status: "not_started",
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        return { ...l, projects: [...(l.projects || []), newProject] };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowProjectModal(false);
    setProjectForm({ title: "", description: "", due: "", timeEst: "", difficulty: "Beginner", techStack: [], deliverables: [], status: "not_started" });
    setProjectTechInput("");
    setProjectDeliverableInput("");
  };

  const handleAddExamSubmit = () => {
    if (!editingCourse || !activeLevelId) return;
    const newExam: Exam = {
      id: `exam-${Date.now()}`,
      title: examForm.title || "Exam",
      duration: examForm.duration || 60,
      questionsCount: examQuestions.length || examForm.questionsCount || 10,
      passingScore: examForm.passingScore || 50,
      date: examForm.date || "",
      status: "upcoming",
      attempts: examForm.attempts && examForm.attempts > 0 ? examForm.attempts : 3,
      attemptsUsed: 0,
      questions: examQuestions.map((q) => ({ id: q.id, type: "multiple_choice", question: q.question, options: q.options, correctAnswer: q.correctAnswer })),
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        return { ...l, exams: [...l.exams, newExam] };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowExamModal(false);
    setExamForm({ title: "", duration: 60, questionsCount: 10, passingScore: 50, date: "", status: "upcoming", attempts: 3, attemptsUsed: 0 });
    setExamQuestions([]);
    setExamQForm({ question: "", options: ["", "", "", ""], correctAnswer: 0 });
  };

  const handleAddCertSubmit = () => {
    if (!editingCourse || !activeLevelId) return;
    const newCert: Certification = {
      id: `CERT-${Date.now()}`,
      title: certForm.title || "Certificate",
      requirement: certForm.requirement || "",
      issued: false,
      icon: certForm.icon || "Trophy",
      color: certForm.color || "var(--accent-gold)",
    };
    const updatedLevels = editingCourse.levels.map((l) => {
      if (l.id === activeLevelId) {
        return { ...l, certification: newCert };
      }
      return l;
    });
    setEditingCourse({ ...editingCourse, levels: updatedLevels });
    setShowCertModal(false);
    setCertForm({ title: "", requirement: "", issued: false, icon: "Trophy", color: "var(--accent-gold)" });
  };

  return (
    <div className={styles.page}>
      {toast && <div style={{ position: "fixed", bottom: "24px", right: "24px", background: "#111", color: "#fff", padding: "1rem 1.5rem", borderRadius: "10px", zIndex: 9999, fontWeight: 600, fontSize: "0.9rem", boxShadow: "0 4px 24px rgba(0,0,0,0.3)", maxWidth: "340px" }}>{toast}</div>}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}><Crown size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Course Administration</h1>
          <p className={styles.subtitle}>Create unlimited courses, design multi-level structures, and manage digital media assets.</p>
        </div>
        <button className="btn-primary" onClick={handleCreateNewCourse}>
          <Sparkles size={16} style={{ marginRight: "0.5rem", display: "inline", verticalAlign: "middle" }} /> Create New Course
        </button>
      </div>

      {/* Courses Grid */}
      <div className={styles.courseGrid}>
        {courses.map((course) => (
          <div key={course.id} className={styles.courseCard}>
            <div className={styles.courseCover} style={{ backgroundImage: `url(${course.coverImage || COVER_PRESETS[0]})` }}>
              <div className={styles.courseCoverOverlay}></div>
              <span className={styles.courseCodeBadge}>{course.code}</span>
            </div>
            <div className={styles.courseContent}>
              <h3 className={styles.courseTitle}>{course.title}</h3>
              <p className={styles.courseSubtitle}>{course.subtitle}</p>
              <div className={styles.courseStats}>
                <div className={styles.courseStat}><span><Signal size={14} style={{ display: "inline", verticalAlign: "middle" }} /></span> {course.levels?.length || 0} Levels</div>
                <div className={styles.courseStat}><span><Users size={14} style={{ display: "inline", verticalAlign: "middle" }} /></span> {course.enrolled?.toLocaleString()} Students</div>
                <div className={styles.courseStat}><span><Star size={14} style={{ display: "inline", verticalAlign: "middle" }} /></span> {course.rating}</div>
              </div>
            </div>
            <div className={styles.courseActions}>
              <button className="btn-primary btn-sm" style={{ flex: 1, justifyContent: "center" }} onClick={() => setEditingCourse(course)}>
                <Edit size={16} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Manage Course
              </button>
              <button className="btn-outline btn-sm" title="Delete Course" onClick={() => deleteCourse(course.id)}>
                <Trash2 size={16} style={{ display: "inline", verticalAlign: "middle" }} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Course Editor Modal */}
      {editingCourse && (
        <div className={styles.modalOverlay} onClick={() => setEditingCourse(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Editing: {editingCourse.title}</h2>
              <button className="btn-icon" onClick={() => setEditingCourse(null)}>✕</button>
            </div>

            <div className={styles.modalTabs}>
              <button className={`${styles.tab} ${activeTab === "details" ? styles.tabActive : ""}`} onClick={() => setActiveTab("details")}>Course Details</button>
              <button className={`${styles.tab} ${activeTab === "media" ? styles.tabActive : ""}`} onClick={() => setActiveTab("media")}>Media & PDFs</button>
              <button className={`${styles.tab} ${activeTab === "levels" ? styles.tabActive : ""}`} onClick={() => setActiveTab("levels")}>Curriculum · Modules &amp; Lessons ({editingCourse.levels?.length || 0})</button>
            </div>

            <div className={styles.modalBody}>
              {activeTab === "details" && (
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Course Title</label>
                    <input className={styles.formInput} value={editingCourse.title} onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Course Code</label>
                    <input className={styles.formInput} value={editingCourse.code} onChange={(e) => setEditingCourse({ ...editingCourse, code: e.target.value })} />
                  </div>
                  <div className={`${styles.formGroup} ${styles.formFull}`}>
                    <label className={styles.formLabel}>Course Subtitle & Description</label>
                    <textarea className={styles.formTextarea} rows={3} value={editingCourse.subtitle} onChange={(e) => setEditingCourse({ ...editingCourse, subtitle: e.target.value })} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Unlock Cost (T-Coins)</label>
                    <input type="number" min={0} className={styles.formInput} placeholder="0 = Free for everyone" value={editingCourse.coinCost ?? 0} onChange={(e) => setEditingCourse({ ...editingCourse, coinCost: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                    <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>Set <strong>0</strong> to make this course free. Otherwise learners spend this many T-Coins to unlock it.</span>
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Duration (e.g. 10 weeks)</label>
                    <input className={styles.formInput} value={editingCourse.duration} onChange={(e) => setEditingCourse({ ...editingCourse, duration: e.target.value })} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Instructor Name</label>
                    <input className={styles.formInput} placeholder="Prof. John Doe" value={editingCourse.instructor} onChange={(e) => setEditingCourse({ ...editingCourse, instructor: e.target.value })} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Course Icon</label>
                    <select className={styles.formSelect} value={editingCourse.icon} onChange={(e) => setEditingCourse({ ...editingCourse, icon: e.target.value })}>
                      {["BookOpen", "Brain", "Cpu", "Code", "FlaskConical", "Rocket", "Building", "Crown", "GraduationCap", "Database", "Bot", "Globe", "Briefcase", "Award", "Lightbulb", "Microscope", "Calculator", "PenTool", "Music", "Palette", "HeartPulse", "Activity", "Stethoscope", "Scale", "Languages"].map((ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Accent Color</label>
                    <select className={styles.formSelect} value={editingCourse.color} onChange={(e) => setEditingCourse({ ...editingCourse, color: e.target.value })}>
                      <option value="var(--accent-electric)">Electric Blue</option>
                      <option value="#7c3aed">Purple</option>
                      <option value="#f0b429">Gold</option>
                      <option value="#10b981">Emerald</option>
                      <option value="#f97316">Orange</option>
                      <option value="#ec4899">Pink</option>
                    </select>
                  </div>
                </div>
              )}

              {activeTab === "media" && (
                <div className={styles.formGrid}>
                  <div className={styles.formFull}>
                    <label className={styles.formLabel} style={{ marginBottom: "0.5rem" }}>Course Cover Image</label>
                    <div className={styles.uploadZone}>
                      <input type="file" className={styles.uploadInput} accept="image/*" onChange={(e) => e.target.files?.[0] && handleSimulateUpload("cover", e.target.files[0], (url) => setEditingCourse({ ...editingCourse, coverImage: url }))} />
                      <div className={styles.uploadIcon}><Image size={32} /></div>
                      <div className={styles.uploadText}>Drop image file here or click to browse</div>
                      <div className={styles.uploadSub}>Supports JPG, PNG, WEBP (1920x1080 recommended)</div>
                    </div>
                    {editingCourse.coverImage && (
                      <div style={{ marginTop: "1rem" }}>
                        <div style={{ fontSize: "0.8rem", color: "var(--accent-green)", fontWeight: 600, marginBottom: "0.4rem" }}>✓ Cover attached — preview:</div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={editingCourse.coverImage} alt="Cover preview" style={{ width: "100%", maxHeight: "220px", objectFit: "cover", borderRadius: "10px", border: "1px solid var(--primary-border)" }} />
                      </div>
                    )}
                    <label className={styles.formLabel} style={{ marginTop: "1.5rem", marginBottom: "0.5rem" }}>Or select a premium preset:</label>
                    <div className={styles.presetsGrid}>
                      {COVER_PRESETS.map((p, i) => (
                        <div key={i} className={`${styles.presetImg} ${editingCourse.coverImage === p ? styles.presetImgActive : ""}`} style={{ backgroundImage: `url(${p})` }} onClick={() => setEditingCourse({ ...editingCourse, coverImage: p })} />
                      ))}
                    </div>
                  </div>

                  <div className={styles.formFull} style={{ marginTop: "1.5rem" }}>
                    <label className={styles.formLabel} style={{ marginBottom: "0.5rem" }}>Course PDF Syllabus / Overview</label>
                    <div className={styles.uploadZone}>
                      <input type="file" className={styles.uploadInput} accept="application/pdf" onChange={(e) => e.target.files?.[0] && handleSimulateUpload("pdf", e.target.files[0], (url) => setEditingCourse({ ...editingCourse, pdfSyllabus: url }))} />
                      <div className={styles.uploadIcon}><FileText size={32} /></div>
                      <div className={styles.uploadText}>{editingCourse.pdfSyllabus ? "PDF Syllabus Uploaded Successfully (Click to replace)" : "Upload PDF Course Document"}</div>
                      <div className={styles.uploadSub}>Official syllabus accessible by all enrolled students</div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "levels" && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                    <h3>Level Progression Tier</h3>
                    <button className="btn-outline btn-sm" onClick={handleAddLevel}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Add New Level</button>
                  </div>

                  <div style={{ background: "var(--accent-electric-dim)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "0.9rem 1.1rem", marginBottom: "1.5rem", fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    <strong style={{ color: "var(--text-main)" }}>How to build your course (Coursera-style):</strong><br />
                    1. Click <strong>+ Add Module</strong> on a level. &nbsp; 2. On the module, click <strong>+ Lesson</strong>. &nbsp; 3. In the lesson, fill <strong>“Lesson Text Content / Notes”</strong> — this is the reading text students see and click <em>Next</em> through. Add an optional video/PDF too. &nbsp; 4. Click <strong>Save All Changes</strong>.
                  </div>

                  {editingCourse.levels?.map((level) => (
                    <div key={level.id} className={styles.levelCard}>
                      <div className={styles.levelHeader}>
                        <div className={styles.levelTitle}>
                          <span><Signal size={16} style={{ display: "inline", verticalAlign: "middle" }} /></span> {level.name}
                        </div>
                        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                          <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setShowAssignmentModal(true); }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Assignment</button>
                          <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setShowProjectModal(true); }}><Wrench size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Project</button>
                          <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setShowExamModal(true); }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Exam</button>
                          <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setShowCertModal(true); }}><Trophy size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Set Cert</button>
                          <button className="btn-primary btn-sm" onClick={() => handleAddModule(level.id)}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Add Module</button>
                        </div>
                      </div>

                      <div className={styles.levelBody}>
                        {/* Empty state */}
                        {(!level.modules || level.modules.length === 0) && (
                          <div style={{ border: "2px dashed var(--primary-border)", borderRadius: "10px", padding: "1.5rem", textAlign: "center", color: "var(--text-muted)", fontSize: "0.88rem" }}>
                            No modules yet. Click <strong>+ Add Module</strong> above, then add <strong>Lessons</strong> (the reading text students click Next through).
                          </div>
                        )}
                        {/* Modules in Level */}
                        {level.modules?.map((mod) => (
                          <div key={mod.id} className={styles.moduleBox}>
                            <div className={styles.moduleHeader}>
                              <div className={styles.moduleTitle}><Package size={16} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {mod.title}</div>
                              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                                <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setActiveModuleId(mod.id); setShowLessonModal(true); }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Lesson</button>
                                <button className="btn-ghost btn-sm" onClick={() => { setActiveLevelId(level.id); setActiveModuleId(mod.id); setShowQuizModal(true); }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Quiz</button>
                                <button title="Delete module" onClick={() => handleDeleteModule(level.id, mod.id)} style={{ background: "none", border: "1px solid #ef4444", color: "#ef4444", borderRadius: "6px", padding: "0.2rem 0.5rem", cursor: "pointer", fontSize: "0.75rem", fontWeight: 700 }}>✕ Del</button>
                              </div>
                            </div>

                            <div className={styles.lessonList}>
                              {(!mod.lessons || mod.lessons.length === 0) && (
                                <div style={{ color: "var(--text-muted)", fontSize: "0.82rem", fontStyle: "italic", padding: "0.4rem 0" }}>
                                  No lessons yet. Click <strong>+ Lesson</strong> to add the reading text (and optional video/PDF).
                                </div>
                              )}
                              {mod.lessons?.map((lsn) => (
                                <div key={lsn.id} className={styles.lessonRow}>
                                  <div><Play size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {lsn.title} ({lsn.mins} mins)</div>
                                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                    <div className={styles.lessonBadges}>
                                      {lsn.videoUrl && <span className="badge badge-blue"><Video size={12} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Video</span>}
                                      {lsn.pdfUrl && <span className="badge badge-purple"><FileText size={12} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> PDF</span>}
                                      {lsn.imageUrl && <span className="badge badge-gold"><Image size={12} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Img</span>}
                                    </div>
                                    <button title="Remove lesson" onClick={() => handleDeleteLesson(level.id, mod.id, lsn.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", padding: "0.1rem 0.25rem", borderRadius: "4px", lineHeight: 1 }}><X size={13} /></button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {mod.quiz && (
                              <div style={{ background: "var(--accent-electric-dim)", border: "1px solid var(--accent-electric-dim)", padding: "0.75rem 1rem", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span><HelpCircle size={16} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {mod.quiz.title} ({mod.quiz.questions.length} questions)</span>
                                <span className="badge badge-blue">{mod.quiz.mins}m</span>
                              </div>
                            )}
                          </div>
                        ))}

                        {/* Assignments & Exams in Level */}
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
                          {level.assignments?.map((a) => (
                            <div key={a.id} className="badge badge-blue" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}>
                              <ClipboardList size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {a.title} · {a.due}
                            </div>
                          ))}
                          {level.projects?.map((p) => (
                            <div key={p.id} className="badge badge-purple" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}>
                              <Wrench size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {p.title} · {p.difficulty}
                            </div>
                          ))}
                          {level.exams?.map((e) => (
                            <div key={e.id} className="badge badge-gold" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}>
                              <ClipboardCheck size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {e.title} · {e.duration}m
                            </div>
                          ))}
                          {level.certification && (
                            <div className="badge badge-green" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}>
                              <Trophy size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> {level.certification.title}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setEditingCourse(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveCourse} disabled={isSaving}>
                {isSaving ? "Syncing..." : <><Save size={16} style={{ marginRight: "0.5rem", display: "inline", verticalAlign: "middle" }} /> Save All Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lesson Modal */}
      {showLessonModal && (
        <div className={styles.modalOverlay} onClick={() => setShowLessonModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "640px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Add New Lesson</h2>
              <button className="btn-icon" onClick={() => setShowLessonModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Lesson Title</label>
                <input className={styles.formInput} placeholder="e.g. 1.1 Neural Network Basics" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Duration (Minutes)</label>
                <input type="number" className={styles.formInput} value={lessonForm.mins} onChange={(e) => setLessonForm({ ...lessonForm, mins: Number(e.target.value) })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Video Embed URL (Optional)</label>
                <input className={styles.formInput} placeholder="https://www.w3schools.com/html/mov_bbb.mp4" value={lessonForm.videoUrl} onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>PDF Resource (Optional URL or File Upload)</label>
                <input className={styles.formInput} placeholder="https://domain.com/notes.pdf" value={lessonForm.pdfUrl} onChange={(e) => setLessonForm({ ...lessonForm, pdfUrl: e.target.value })} />
                <input type="file" accept="application/pdf" style={{ marginTop: "0.5rem", color: "var(--text-secondary)", fontSize: "0.85rem" }} onChange={(e) => e.target.files?.[0] && handleSimulateUpload("pdf", e.target.files[0], (url) => setLessonForm({ ...lessonForm, pdfUrl: url }))} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Lesson Image Asset (Optional)</label>
                <select className={styles.formSelect} value={lessonForm.imageUrl} onChange={(e) => setLessonForm({ ...lessonForm, imageUrl: e.target.value })}>
                  <option value="">No Image</option>
                  {LESSON_IMG_PRESETS.map((img, i) => (
                    <option key={i} value={img}>Preset Image #{i + 1}</option>
                  ))}
                </select>
                <input type="file" accept="image/*" style={{ marginTop: "0.5rem", color: "var(--text-secondary)", fontSize: "0.85rem" }} onChange={(e) => e.target.files?.[0] && handleSimulateUpload("image", e.target.files[0], (url) => setLessonForm({ ...lessonForm, imageUrl: url }))} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Lesson Text Content / Notes</label>
                <RichTextEditor
                  value={lessonForm.content || ""}
                  onChange={(html) => setLessonForm({ ...lessonForm, content: html })}
                  onImageUpload={uploadAsset}
                  placeholder="Write or paste the lesson reading here — formatted text and images are supported."
                />
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowLessonModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddLessonSubmit}>Add Lesson</button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz Modal */}
      {showQuizModal && (
        <div className={styles.modalOverlay} onClick={() => setShowQuizModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "720px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Create Assessment Quiz</h2>
              <button className="btn-icon" onClick={() => setShowQuizModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Quiz Title</label>
                  <input className={styles.formInput} placeholder="Module Quiz" value={quizForm.title} onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Time Allowed (Minutes)</label>
                  <input type="number" className={styles.formInput} value={quizForm.mins} onChange={(e) => setQuizForm({ ...quizForm, mins: Number(e.target.value) })} />
                </div>
              </div>

              <div style={{ borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "1.5rem" }}>
                <h3>Add Question #{ (quizForm.questions?.length || 0) + 1 }</h3>
                <div className={styles.formGroup} style={{ marginTop: "1rem" }}>
                  <label className={styles.formLabel}>Question Text</label>
                  <input className={styles.formInput} placeholder="What is the derivative of x^2?" value={quizQuestionForm.question} onChange={(e) => setQuizQuestionForm({ ...quizQuestionForm, question: e.target.value })} />
                </div>
                <div className={styles.formGrid} style={{ marginTop: "1rem" }}>
                  {quizQuestionForm.options.map((opt, idx) => (
                    <div key={idx} className={styles.formGroup}>
                      <label className={styles.formLabel} style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>Option {idx + 1} {quizQuestionForm.correctAnswer === idx ? <span style={{ color: "var(--accent-green)", display: "flex", alignItems: "center", gap: "0.25rem" }}><CheckCircle size={14} /> (Correct)</span> : ""}</label>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <input className={styles.formInput} style={{ flex: 1 }} value={opt} onChange={(e) => {
                          const newOpts = [...quizQuestionForm.options];
                          newOpts[idx] = e.target.value;
                          setQuizQuestionForm({ ...quizQuestionForm, options: newOpts });
                        }} />
                        <button className="btn-ghost btn-sm" onClick={() => setQuizQuestionForm({ ...quizQuestionForm, correctAnswer: idx })}>Set Correct</button>
                      </div>
                    </div>
                  ))}
                </div>
                <button className="btn-outline btn-sm" style={{ marginTop: "1.5rem" }} onClick={() => {
                  if (quizQuestionForm.question) {
                    setQuizForm({
                      ...quizForm,
                      questions: [...(quizForm.questions || []), { id: `qq-${Date.now()}`, type: "multiple_choice", ...quizQuestionForm }],
                    });
                    setQuizQuestionForm({ question: "", options: ["", "", "", ""], correctAnswer: 0 });
                  }
                }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Append Question to Quiz</button>
              </div>

              <div>
                <h4>Questions in this Quiz ({quizForm.questions?.length || 0}):</h4>
                {quizForm.questions?.map((q, i) => (
                  <div key={q.id} style={{ background: "rgba(0,0,0,0.02)", padding: "0.75rem", borderRadius: "8px", marginTop: "0.5rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                    {i + 1}. {q.question} (Correct: Option #{(q.correctAnswer ?? 0) + 1})
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowQuizModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddQuizSubmit}>Save Quiz</button>
            </div>
          </div>
        </div>
      )}

      {/* Project Modal */}
      {showProjectModal && (
        <div className={styles.modalOverlay} onClick={() => setShowProjectModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "680px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}><Wrench size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Create Level Project</h2>
              <button className="btn-icon" onClick={() => setShowProjectModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Project Title</label>
                <input className={styles.formInput} placeholder="e.g. Build a Neural Network from Scratch" value={projectForm.title} onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Project Description</label>
                <textarea className={styles.formTextarea} rows={3} placeholder="Describe what students must build and why..." value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Due Date</label>
                  <input className={styles.formInput} value={projectForm.due} onChange={(e) => setProjectForm({ ...projectForm, due: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Estimated Time</label>
                  <input className={styles.formInput} placeholder="e.g. 8 hours" value={projectForm.timeEst} onChange={(e) => setProjectForm({ ...projectForm, timeEst: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Difficulty Level</label>
                  <select className={styles.formSelect} value={projectForm.difficulty} onChange={(e) => setProjectForm({ ...projectForm, difficulty: e.target.value as Project["difficulty"] })}>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Tech Stack (press Enter to add)</label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input className={styles.formInput} style={{ flex: 1 }} placeholder="e.g. Python, PyTorch" value={projectTechInput} onChange={(e) => setProjectTechInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && projectTechInput.trim()) { setProjectForm({ ...projectForm, techStack: [...(projectForm.techStack || []), projectTechInput.trim()] }); setProjectTechInput(""); } }} />
                  <button className="btn-ghost btn-sm" onClick={() => { if (projectTechInput.trim()) { setProjectForm({ ...projectForm, techStack: [...(projectForm.techStack || []), projectTechInput.trim()] }); setProjectTechInput(""); } }}>Add</button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.5rem" }}>
                  {(projectForm.techStack || []).map((t, i) => <span key={i} className="badge badge-blue" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }} onClick={() => setProjectForm({ ...projectForm, techStack: (projectForm.techStack || []).filter((_, idx) => idx !== i) })}>{t} <X size={12} /></span>)}
                </div>
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Deliverables (press Enter to add)</label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input className={styles.formInput} style={{ flex: 1 }} placeholder="e.g. Working Jupyter notebook" value={projectDeliverableInput} onChange={(e) => setProjectDeliverableInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && projectDeliverableInput.trim()) { setProjectForm({ ...projectForm, deliverables: [...(projectForm.deliverables || []), projectDeliverableInput.trim()] }); setProjectDeliverableInput(""); } }} />
                  <button className="btn-ghost btn-sm" onClick={() => { if (projectDeliverableInput.trim()) { setProjectForm({ ...projectForm, deliverables: [...(projectForm.deliverables || []), projectDeliverableInput.trim()] }); setProjectDeliverableInput(""); } }}>Add</button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", marginTop: "0.5rem" }}>
                  {(projectForm.deliverables || []).map((d, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", background: "rgba(0,0,0,0.03)", padding: "0.4rem 0.75rem", borderRadius: "6px", fontSize: "0.85rem", color: "var(--text-secondary)" }}><span>• {d}</span><span style={{ cursor: "pointer", color: "#ef4444" }} onClick={() => setProjectForm({ ...projectForm, deliverables: (projectForm.deliverables || []).filter((_, idx) => idx !== i) })}><X size={14} /></span></div>)}
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowProjectModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddProjectSubmit}><Wrench size={16} style={{ marginRight: "0.5rem", display: "inline", verticalAlign: "middle" }} /> Create Project</button>
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {showAssignmentModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAssignmentModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Add Level Assignment</h2>
              <button className="btn-icon" onClick={() => setShowAssignmentModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Assignment Title</label>
                <input className={styles.formInput} value={assignmentForm.title} onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Due Date</label>
                <input className={styles.formInput} value={assignmentForm.due} onChange={(e) => setAssignmentForm({ ...assignmentForm, due: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Estimated Time (e.g. 4 hours)</label>
                <input className={styles.formInput} value={assignmentForm.timeEst} onChange={(e) => setAssignmentForm({ ...assignmentForm, timeEst: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Instructions / Project Rubric</label>
                <textarea className={styles.formTextarea} rows={4} value={assignmentForm.instructions} onChange={(e) => setAssignmentForm({ ...assignmentForm, instructions: e.target.value })} />
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowAssignmentModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddAssignmentSubmit}>Add Assignment</button>
            </div>
          </div>
        </div>
      )}

      {/* Exam Modal */}
      {showExamModal && (
        <div className={styles.modalOverlay} onClick={() => setShowExamModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Create Level Exam</h2>
              <button className="btn-icon" onClick={() => setShowExamModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Exam Title</label>
                <input className={styles.formInput} value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Duration (Minutes)</label>
                  <input type="number" className={styles.formInput} value={examForm.duration} onChange={(e) => setExamForm({ ...examForm, duration: Number(e.target.value) })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Questions Count</label>
                  <input type="number" className={styles.formInput} value={examForm.questionsCount} onChange={(e) => setExamForm({ ...examForm, questionsCount: Number(e.target.value) })} />
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Passing Score (%)</label>
                  <input type="number" className={styles.formInput} value={examForm.passingScore} onChange={(e) => setExamForm({ ...examForm, passingScore: Number(e.target.value) })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Exam Date</label>
                  <input className={styles.formInput} value={examForm.date} onChange={(e) => setExamForm({ ...examForm, date: e.target.value })} />
                </div>
              </div>

              {/* Exam Questions authoring */}
              <div style={{ marginTop: "1.5rem", borderTop: "1px solid var(--primary-border)", paddingTop: "1.25rem" }}>
                <label className={styles.formLabel} style={{ marginBottom: "0.75rem", display: "block" }}>
                  Exam Questions ({examQuestions.length})
                </label>

                {examQuestions.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
                    {examQuestions.map((q, qi) => (
                      <div key={q.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", background: "rgba(0,0,0,0.03)", borderRadius: "8px", padding: "0.5rem 0.75rem" }}>
                        <span style={{ fontSize: "0.85rem", color: "var(--text-main)" }}>{qi + 1}. {q.question} <em style={{ color: "var(--accent-green)" }}>(✓ {q.options[q.correctAnswer]})</em></span>
                        <button className="btn-icon" onClick={() => setExamQuestions(examQuestions.filter((x) => x.id !== q.id))}><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ background: "rgba(0,0,0,0.02)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  <input className={styles.formInput} placeholder="Question text" value={examQForm.question} onChange={(e) => setExamQForm({ ...examQForm, question: e.target.value })} />
                  {examQForm.options.map((opt, oi) => (
                    <div key={oi} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <input type="radio" name="examCorrect" checked={examQForm.correctAnswer === oi} onChange={() => setExamQForm({ ...examQForm, correctAnswer: oi })} title="Mark as correct answer" />
                      <input className={styles.formInput} placeholder={`Option ${String.fromCharCode(65 + oi)}`} value={opt} onChange={(e) => { const opts = [...examQForm.options]; opts[oi] = e.target.value; setExamQForm({ ...examQForm, options: opts }); }} />
                    </div>
                  ))}
                  <button className="btn-outline btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => {
                    if (!examQForm.question.trim() || examQForm.options.some((o) => !o.trim())) { showToast("Fill in the question and all four options."); return; }
                    setExamQuestions([...examQuestions, { id: `eq-${Date.now()}`, question: examQForm.question, options: [...examQForm.options], correctAnswer: examQForm.correctAnswer }]);
                    setExamQForm({ question: "", options: ["", "", "", ""], correctAnswer: 0 });
                  }}><Plus size={14} style={{ marginRight: "0.25rem", display: "inline", verticalAlign: "middle" }} /> Add Question</button>
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowExamModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddExamSubmit}>Add Exam</button>
            </div>
          </div>
        </div>
      )}

      {/* Certification Modal */}
      {showCertModal && (
        <div className={styles.modalOverlay} onClick={() => setShowCertModal(false)}>
          <div className={styles.modal} style={{ maxWidth: "600px" }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Set Level Certification</h2>
              <button className="btn-icon" onClick={() => setShowCertModal(false)}><X size={16} /></button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Certificate Title</label>
                <input className={styles.formInput} placeholder="e.g. Certified AI Specialist" value={certForm.title} onChange={(e) => setCertForm({ ...certForm, title: e.target.value })} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Issuance Requirement</label>
                <input className={styles.formInput} value={certForm.requirement} onChange={(e) => setCertForm({ ...certForm, requirement: e.target.value })} />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Badge Icon Emoji</label>
                  <input className={styles.formInput} value={certForm.icon} onChange={(e) => setCertForm({ ...certForm, icon: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Badge Color</label>
                  <select className={styles.formSelect} value={certForm.color} onChange={(e) => setCertForm({ ...certForm, color: e.target.value })}>
                    <option value="var(--accent-electric)">Electric Blue</option>
                    <option value="#7c3aed">Purple</option>
                    <option value="#f0b429">Gold</option>
                    <option value="#10b981">Emerald</option>
                    <option value="#ec4899">Pink</option>
                  </select>
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className="btn-outline" onClick={() => setShowCertModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleAddCertSubmit}>Set Certification</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
