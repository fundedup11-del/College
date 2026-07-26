/**
 * Pure mapping functions: Supabase DB rows (snake_case) → camelCase domain types.
 *
 * Keeping these isolated and pure makes the CourseContext assembly simpler and the
 * conversions unit-testable.
 *
 * Requirements: 5.1, 5.4
 */
import type {
  Lesson,
  QuizQuestion,
  QuestionType,
  Quiz,
  Exam,
  Certification,
} from "@/context/initialCourses";
import type {
  LessonRow,
  QuizQuestionRow,
  QuizRow,
  ExamRow,
  CourseCertificationRow,
} from "@/lib/types/db";

/** Map a lesson row to the domain Lesson, marking completion from the user's progress. */
export function mapLesson(lsn: LessonRow, completedLessons: string[]): Lesson {
  return {
    id: lsn.id,
    title: lsn.title,
    mins: lsn.mins ?? 0,
    done: completedLessons.includes(lsn.id),
    active: true,
    locked: false,
    videoUrl: lsn.video_url ?? undefined,
    pdfUrl: lsn.pdf_url ?? undefined,
    imageUrl: lsn.image_url ?? undefined,
    content: lsn.content ?? undefined,
    transcript: lsn.transcript ?? undefined,
  };
}

/** Map a quiz_questions row to the domain QuizQuestion. */
export function mapQuizQuestion(qq: QuizQuestionRow): QuizQuestion {
  return {
    id: qq.id,
    type: (qq.type ?? "multiple_choice") as QuestionType,
    question: qq.question,
    options: (qq.options_json as string[] | null) ?? undefined,
    correctAnswer: qq.correct_answer_idx ?? undefined,
  };
}

/** Map a quiz row plus its questions to the domain Quiz. */
export function mapQuiz(quiz: QuizRow, questions: QuizQuestionRow[]): Quiz {
  return {
    id: quiz.id,
    title: quiz.title,
    mins: quiz.mins ?? 0,
    passingScore: quiz.passing_score ?? 80,
    questions: questions.map(mapQuizQuestion),
  };
}

/** Map an exam row to the domain Exam, deriving status from passed exams. */
export function mapExam(
  e: ExamRow,
  passedExams: string[],
  questions: QuizQuestionRow[] = []
): Exam {
  const passed = passedExams.includes(e.id);
  return {
    id: e.id,
    title: e.title,
    duration: e.duration_mins ?? 0,
    questionsCount: e.questions_count ?? questions.length,
    passingScore: e.passing_score ?? 0,
    date: e.date_str ?? "",
    status: passed ? "passed" : "upcoming",
    attempts: e.attempts_allowed && e.attempts_allowed > 0 ? e.attempts_allowed : 3,
    attemptsUsed: passed ? 1 : 0,
    questions: questions.map(mapQuizQuestion),
  };
}

/** Map a course_certifications row to the domain Certification. */
export function mapCertification(
  cert: CourseCertificationRow,
  issued: boolean
): Certification {
  return {
    id: cert.id,
    title: cert.title,
    requirement: cert.requirement ?? "",
    issued,
    icon: cert.icon ?? "",
    color: cert.color ?? "",
  };
}
