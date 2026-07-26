"use client";
import { supabase } from "@/lib/supabase";
import { mapLesson, mapQuiz, mapExam, mapCertification } from "@/lib/mappers/curriculum";
import { generateVerificationHash } from "@/lib/certificates";
import { computeUnlockState, type ULevel } from "@/lib/unlock";
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import {
  Course,
  CourseLevel,
  CourseModule,
  Lesson,
  Quiz,
  QuizResult,
  Assignment,
  Project,
  Exam,
  Certification,
} from "./initialCourses";

export type { Project, QuizResult };

interface CourseContextType {
  courses: Course[];
  activeCourseId: string;
  setActiveCourseId: (id: string) => void;
  saveQuizResult: (courseId: string, levelId: string, moduleId: string, result: QuizResult) => void;
  saveExamResult: (courseId: string, levelId: string, examId: string, passed: boolean, score: number) => void;
  updateLessonProgress: (courseId: string, levelId: string, moduleId: string, lessonId: string, done: boolean) => void;
  submitAssignment: (courseId: string, levelId: string, assignmentId: string, submissionText?: string) => void;
  addCourse: (course: Course) => void;
  updateCourse: (course: Course) => void;
  deleteCourse: (id: string) => void;
  loading: boolean;
  loadError: string | null;
  enrolledCourseIds: string[];
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export function CourseProvider({ children }: { children: ReactNode }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string>("TC-101");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<string[]>([]);

  useEffect(() => {
    async function fetchFullCurriculum() {
      setLoadError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();

        // 1. Fetch user progress & enrollments
        let completedLessons: string[] = [];
        let passedExams: string[] = [];
        let myEnrollments: string[] = [];
        if (user) {
          const [{ data: progressData }, { data: enrollmentData }] = await Promise.all([
            supabase.from("user_progress").select("*").eq("student_id", user.id),
            supabase.from("enrollments").select("course_id").eq("student_id", user.id).eq("status", "active")
          ]);
          
          if (progressData) {
            progressData.forEach((p: any) => {
              completedLessons.push(...(p.completed_lessons || []));
              passedExams.push(...(p.passed_exams || []));
            });
          }
          if (enrollmentData) {
            myEnrollments = enrollmentData.map((e: any) => e.course_id);
          }
        }
        setEnrolledCourseIds(myEnrollments);

        // 2. Fetch quizzes & assignments status
        let quizResultsMap: Record<string, any> = {};
        let assignmentStatusMap: Record<string, string> = {};
        if (user) {
          const { data: qRes } = await supabase.from("quiz_results").select("*").eq("student_id", user.id);
          qRes?.forEach((q: any) => quizResultsMap[q.quiz_id] = q);

          // Fetch assignment submissions by both student_id and email for backwards compatibility
          if (user.email) {
            const { data: mySubs } = await supabase
              .from("submissions")
              .select("*")
              .or(`student_id.eq.${user.id},email.eq.${user.email}`);
            mySubs?.forEach((sub: any) => {
              if (sub.assignment_id) {
                assignmentStatusMap[sub.assignment_id] = sub.graded ? "graded" : "submitted";
              } else if (sub.assignment) {
                assignmentStatusMap[sub.assignment] = sub.graded ? "graded" : "submitted";
              }
            });
          }
        }

        // 3. Fetch all curriculum data
        const [
          { data: coursesData },
          { data: levelsData },
          { data: modulesData },
          { data: lessonsData },
          { data: quizzesData },
          { data: questionsData },
          { data: assignmentsData },
          { data: examsData },
          { data: examQuestionsData },
          { data: certsData }
        ] = await Promise.all([
          supabase.from("courses").select("*"),
          supabase.from("course_levels").select("*").order("level_order", { ascending: true }),
          supabase.from("course_modules").select("*").order("module_order", { ascending: true }),
          supabase.from("lessons").select("*").order("lesson_order", { ascending: true }),
          supabase.from("quizzes").select("*"),
          supabase.from("quiz_questions").select("*").order("question_order", { ascending: true }),
          supabase.from("assignments").select("*"),
          supabase.from("exams").select("*"),
          supabase.from("exam_questions").select("*").order("question_order", { ascending: true }),
          supabase.from("course_certifications").select("*")
        ]);

        if (!coursesData) return;

        // Build the tree
        const builtCourses: Course[] = coursesData.map((c: any) => {
          const cLevels = levelsData?.filter((l: any) => l.course_id === c.id).map((l: any) => {
            const lModules = modulesData?.filter((m: any) => m.level_id === l.id).map((m: any) => {
              
              const mLessons = lessonsData?.filter((lsn: any) => lsn.module_id === m.id).map((lsn: any) => mapLesson(lsn, completedLessons)) || [];

              const mQuiz = quizzesData?.find((q: any) => q.module_id === m.id);
              let qResult = undefined;
              let qObj = undefined;
              if (mQuiz) {
                const qQuestions = questionsData?.filter((qq: any) => qq.quiz_id === mQuiz.id) || [];
                qObj = mapQuiz(mQuiz, qQuestions);

                const userQuizRes = quizResultsMap[mQuiz.id];
                if (userQuizRes) {
                  qResult = {
                    quizId: mQuiz.id,
                    score: userQuizRes.score,
                    passed: userQuizRes.passed,
                    answers: userQuizRes.answers || {},
                    submittedAt: userQuizRes.attempted_at
                  };
                }
              }

              return {
                id: m.id,
                title: m.title,
                done: mLessons.every((ls: any) => ls.done) && (!mQuiz || qResult?.passed),
                active: true,
                locked: l.locked_by_default, // simplistic
                lessons: mLessons,
                quiz: qObj,
                quizResult: qResult
              };
            }) || [];

            const rawAssignments = assignmentsData?.filter((a: any) => a.level_id === l.id) || [];
            
            const lAssignments = rawAssignments.filter((a: any) => a.type !== 'typed_project' || !a.rubric_json?.difficulty).map((a: any) => {
              const status = assignmentStatusMap[a.id] || assignmentStatusMap[a.title] || 'pending';
              return {
                id: a.id,
                title: a.title,
                type: a.type,
                due: a.due,
                timeEst: a.time_est,
                instructions: a.instructions,
                rubric: a.rubric_json,
                status: status
              };
            });

            const lProjects = rawAssignments.filter((a: any) => a.type === 'typed_project' && a.rubric_json?.difficulty).map((a: any) => {
              const status = assignmentStatusMap[a.id] || assignmentStatusMap[a.title] || 'not_started';
              return {
                id: a.id,
                title: a.title,
                description: a.instructions,
                due: a.due,
                timeEst: a.time_est,
                difficulty: a.rubric_json.difficulty || "Intermediate",
                techStack: a.rubric_json.techStack || [],
                deliverables: a.rubric_json.deliverables || [],
                status: status
              };
            });

            const lExams = examsData?.filter((e: any) => e.level_id === l.id).map((e: any) => mapExam(e, passedExams, (examQuestionsData || []).filter((eq: any) => eq.exam_id === e.id))) || [];

            const lCert = certsData?.find((c: any) => c.level_id === l.id);
            let certObj = undefined;
            if (lCert) {
              certObj = mapCertification(lCert, lExams.every((e: any) => e.status === 'passed'));
            }

            return {
              id: l.id,
              name: l.name,
              description: l.description,
              locked: l.locked_by_default,
              modules: lModules,
              assignments: lAssignments,
              projects: lProjects,
              exams: lExams,
              certification: certObj
            };
          }) || [];

          return {
            id: c.id,
            code: c.code,
            title: c.title,
            subtitle: c.subtitle,
            price: c.price,
            coinCost: c.coin_cost ?? 0,
            duration: c.duration,
            lessonsCount: 0,
            icon: c.icon,
            color: c.color,
            coverImage: c.cover_image,
            pdfSyllabus: c.pdf_syllabus,
            liveMeetLink: c.live_meet_link,
            enrolled: c.enrolled || 0,
            rating: c.rating || 5.0,
            instructor: c.instructor,
            levels: cLevels
          };
        });

        // Apply sequential unlocking based on persisted progress and level exam gating.
        const unlockExamByLevel: Record<string, string | null> = {};
        levelsData?.forEach((l: any) => {
          unlockExamByLevel[l.id] = l.unlock_exam_id ?? null;
        });
        builtCourses.forEach((course) => {
          const uLevels: ULevel[] = course.levels.map((l) => ({
            id: l.id,
            // Force strict sequential progression (Coursera style)
            alwaysUnlocked: false,
            unlockExamId: unlockExamByLevel[l.id] ?? null,
            modules: l.modules.map((m) => ({
              id: m.id,
              alwaysUnlocked: false,
              hasQuiz: !!m.quiz,
              quizPassed: !!m.quizResult?.passed,
              lessons: m.lessons.map((ls) => ({ id: ls.id, done: ls.done })),
            })),
          }));
          const unlockState = computeUnlockState(uLevels, passedExams);
          course.levels.forEach((l) => {
            l.locked = unlockState.levels[l.id]?.locked ?? false;
            l.modules.forEach((m) => {
              m.locked = unlockState.modules[m.id]?.locked ?? false;
              m.lessons.forEach((ls) => {
                ls.locked = unlockState.lessons[ls.id]?.locked ?? false;
              });
            });
          });
        });

        setCourses(builtCourses);
      } catch (e) {
        console.error("Failed to load full curriculum", e);
        setLoadError(
          e instanceof Error ? e.message : "Failed to load curriculum data."
        );
      } finally {
        setLoading(false);
      }
    }

    fetchFullCurriculum();
  }, []);

  const saveQuizResult = async (courseId: string, levelId: string, moduleId: string, result: QuizResult) => {
    // 1. Update local state
    setCourses(prev => prev.map(c => {
      if (c.id !== courseId) return c;
      const levels = c.levels.map(l => {
        if (l.id !== levelId) return l;
        const modules = l.modules.map(m => {
          if (m.id !== moduleId) return m;
          return { ...m, quizResult: result, done: result.passed };
        });
        return { ...l, modules };
      });
      return { ...c, levels };
    }));

    // 2. Persist to DB
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("quiz_results").insert({
      student_id: user.id,
      course_id: courseId,
      quiz_id: result.quizId,
      score: result.score,
      passed: result.passed,
      answers: result.answers
    });
  };

  const saveExamResult = async (courseId: string, levelId: string, examId: string, passed: boolean, score: number) => {
    setCourses(prev => prev.map(c => {
      if (c.id !== courseId) return c;
      const levels = c.levels.map(l => {
        if (l.id !== levelId) return l;
        const exams = l.exams.map(e => {
          if (e.id === examId) return { ...e, status: (passed ? "passed" : "failed") as "passed" | "failed", score, attemptsUsed: e.attemptsUsed + 1 };
          return e;
        });
        return { ...l, exams, certification: l.certification ? { ...l.certification, issued: passed } : l.certification };
      });
      return { ...c, levels };
    }));

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    // Quick append to user_progress passed_exams array (filter by course_id to avoid .single() crash on multi-row results)
    const { data: current } = await supabase.from("user_progress").select("passed_exams").eq("student_id", user.id).eq("course_id", courseId).maybeSingle();
    const passed_exams = current?.passed_exams || [];
    if (passed && !passed_exams.includes(examId)) {
      passed_exams.push(examId);
      await supabase.from("user_progress").upsert({
        student_id: user.id,
        course_id: courseId,
        passed_exams
      }, { onConflict: "student_id, course_id" });
    }

    // Insert into detailed exam_results table for instructors
    await supabase.from("exam_results").insert({
      student_id: user.id,
      course_id: courseId,
      exam_id: examId,
      score: score,
      passed: passed
    });

    // If passed, issue the certificate via the server-authoritative route.
    // Issuance is NOT done client-side: the server re-verifies the passing
    // exam_results row before minting the credential.
    if (passed) {
      const { data: { session } } = await supabase.auth.getSession();
      const accessToken = session?.access_token;
      if (accessToken) {
        try {
          await fetch("/api/certificates/issue", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ courseId, levelId, examId }),
          });
        } catch (err) {
          console.error("Certificate issuance request failed:", err);
        }
      }
    }
  };

  const updateLessonProgress = async (courseId: string, levelId: string, moduleId: string, lessonId: string, done: boolean) => {
    setCourses(prev => prev.map(c => {
      if (c.id !== courseId) return c;
      const levels = c.levels.map(l => {
        if (l.id !== levelId) return l;
        const modules = l.modules.map(m => {
          if (m.id !== moduleId) return m;
          const lessons = m.lessons.map(lsn => {
            if (lsn.id === lessonId) return { ...lsn, done };
            return lsn;
          });
          return { ...m, lessons };
        });
        return { ...l, modules };
      });
      return { ...c, levels };
    }));

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: current } = await supabase.from("user_progress").select("completed_lessons").eq("student_id", user.id).eq("course_id", courseId).maybeSingle();
    let completed = current?.completed_lessons || [];
    if (done && !completed.includes(lessonId)) {
      completed.push(lessonId);
    } else if (!done && completed.includes(lessonId)) {
      completed = completed.filter((id: string) => id !== lessonId);
    }

    await supabase.from("user_progress").upsert({
      student_id: user.id,
      course_id: courseId,
      completed_lessons: completed
    }, { onConflict: "student_id, course_id" });
  };

  const submitAssignment = async (courseId: string, levelId: string, assignmentId: string, submissionText?: string) => {
    let assignmentTitle = "";
    let assignmentCourse = "";

    setCourses(prev => prev.map(c => {
      if (c.id === courseId) {
        assignmentCourse = c.title;
        const levels = c.levels.map(l => {
          if (l.id === levelId) {
            const assignments = l.assignments.map(a => {
              if (a.id === assignmentId) {
                assignmentTitle = a.title;
                return { ...a, status: "submitted" as const };
              }
              return a;
            });
            return { ...l, assignments };
          }
          return l;
        });
        return { ...c, levels };
      }
      return c;
    }));

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const email = user.email || "unknown";
    const name = user.user_metadata?.full_name || email.split("@")[0];

    // Determine if it's a file URL submission
    const isFileUrl = submissionText?.startsWith('File: http');
    const fileUrl = isFileUrl ? submissionText?.replace('File: ', '') : undefined;
    const textContent = isFileUrl ? undefined : submissionText;

    await supabase.from("submissions").upsert({
      student: name,
      student_name: name,
      email: email,
      user_id: user.id,
      assignment: assignmentTitle,
      assignment_id: assignmentId,
      course: assignmentCourse,
      course_id: courseId,
      level_id: levelId,
      content: textContent || "File submitted.",
      file_url: fileUrl || null,
      graded: false,
      created_at: new Date().toISOString()
    }, { onConflict: 'user_id, assignment_id' });
  };

  const addCourse = (course: Course) => {
    setCourses(prev => [course, ...prev]);
    void persistCourse(course);
  };

  const updateCourse = (course: Course) => {
    setCourses(prev => prev.map(c => c.id === course.id ? course : c));
    void persistCourse(course);
  };

  // Persist a full course tree (course → levels → modules → lessons/quizzes/questions,
  // plus level assignments/projects/exams/certification) to the curriculum tables.
  // Best-effort: local state already updated; errors are logged, not thrown.
  const persistCourse = async (course: Course) => {
    try {
      await supabase.from("courses").upsert({
        id: course.id,
        code: course.code,
        title: course.title,
        subtitle: course.subtitle,
        price: course.price,
        coin_cost: course.coinCost ?? 0,
        duration: course.duration,
        icon: course.icon,
        color: course.color,
        cover_image: course.coverImage ?? null,
        pdf_syllabus: course.pdfSyllabus ?? null,
        enrolled: course.enrolled ?? 0,
        rating: course.rating ?? 0,
        instructor: course.instructor,
      });

      const levels = course.levels || [];
      for (let li = 0; li < levels.length; li++) {
        const l = levels[li];
        await supabase.from("course_levels").upsert({
          id: l.id,
          course_id: course.id,
          name: l.name,
          description: l.description ?? null,
          level_order: li,
          locked_by_default: l.locked ?? false,
        });

        const modules = l.modules || [];
        for (let mi = 0; mi < modules.length; mi++) {
          const m = modules[mi];
          await supabase.from("course_modules").upsert({
            id: m.id,
            level_id: l.id,
            title: m.title,
            module_order: mi,
          });

          const lessons = m.lessons || [];
          for (let lsi = 0; lsi < lessons.length; lsi++) {
            const lsn = lessons[lsi];
            await supabase.from("lessons").upsert({
              id: lsn.id,
              module_id: m.id,
              title: lsn.title,
              mins: lsn.mins ?? 0,
              lesson_order: lsi,
              video_url: lsn.videoUrl ?? null,
              pdf_url: lsn.pdfUrl ?? null,
              image_url: lsn.imageUrl ?? null,
              content: lsn.content ?? null,
            });
          }

          if (m.quiz) {
            await supabase.from("quizzes").upsert({
              id: m.quiz.id,
              module_id: m.id,
              title: m.quiz.title,
              mins: m.quiz.mins ?? 0,
              passing_score: m.quiz.passingScore ?? 80,
            });
            const questions = m.quiz.questions || [];
            for (let qi = 0; qi < questions.length; qi++) {
              const qq = questions[qi];
              await supabase.from("quiz_questions").upsert({
                id: qq.id,
                quiz_id: m.quiz.id,
                type: qq.type,
                question: qq.question,
                options_json: qq.options ?? null,
                correct_answer_idx: qq.correctAnswer ?? null,
                question_order: qi,
              });
            }
          }
        }

        for (const a of l.assignments || []) {
          await supabase.from("assignments").upsert({
            id: a.id,
            level_id: l.id,
            title: a.title,
            type: a.type,
            due: a.due,
            time_est: a.timeEst,
            instructions: a.instructions,
            rubric_json: a.rubric ?? null,
          });
        }

        for (const p of l.projects || []) {
          await supabase.from("assignments").upsert({
            id: p.id,
            level_id: l.id,
            title: p.title,
            type: "typed_project",
            due: p.due,
            time_est: p.timeEst,
            instructions: p.description,
            rubric_json: {
              difficulty: p.difficulty,
              techStack: p.techStack,
              deliverables: p.deliverables,
            },
          });
        }

        for (const e of l.exams || []) {
          await supabase.from("exams").upsert({
            id: e.id,
            level_id: l.id,
            title: e.title,
            duration_mins: e.duration ?? 0,
            questions_count: e.questionsCount ?? 0,
            passing_score: e.passingScore ?? 0,
            date_str: e.date ?? null,
            attempts_allowed: e.attempts ?? 0,
          });
        }

        if (l.certification) {
          await supabase.from("course_certifications").upsert({
            id: l.certification.id,
            level_id: l.id,
            title: l.certification.title,
            requirement: l.certification.requirement ?? null,
            icon: l.certification.icon ?? null,
            color: l.certification.color ?? null,
          });
        }
      }
    } catch (e) {
      console.error("Failed to persist course tree", e);
    }
  };

  const deleteCourse = async (id: string) => {
    setCourses(prev => prev.filter(c => c.id !== id));
    await supabase.from("courses").delete().eq("id", id);
  };

  return (
    <CourseContext.Provider
      value={{
        courses,
        activeCourseId,
        setActiveCourseId,
        saveQuizResult,
        saveExamResult,
        updateLessonProgress,
        submitAssignment,
        addCourse,
        updateCourse,
        deleteCourse,
        loading,
        loadError,
        enrolledCourseIds
      }}
    >
      {children}
    </CourseContext.Provider>
  );
}

export function useCourses() {
  const context = useContext(CourseContext);
  if (!context) {
    throw new Error("useCourses must be used within a CourseProvider");
  }
  return context;
}
