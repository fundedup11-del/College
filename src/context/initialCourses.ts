export interface Lesson {
  id: string;
  title: string;
  mins: number;
  done: boolean;
  active: boolean;
  locked: boolean;
  videoUrl?: string;
  pdfUrl?: string;
  imageUrl?: string;
  content?: string;
  transcript?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  due: string;
  timeEst: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  techStack: string[];
  deliverables: string[];
  status: 'not_started' | 'in_progress' | 'submitted' | 'graded';
  grade?: string;
  pdfUrl?: string;
  imageUrl?: string;
}

export type QuestionType = 'multiple_choice' | 'true_false' | 'match_column' | 'fill_blank' | 'short_answer';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  question: string;
  // multiple_choice & true_false
  options?: string[];
  correctAnswer?: number; // index for mc/tf
  // match_column
  matchLeft?: string[];
  matchRight?: string[];
  matchCorrect?: number[]; // matchCorrect[i] = index of right that matches left[i]
  // fill_blank: question contains ___ placeholder
  fillAnswer?: string; // correct word/phrase
  // short_answer
  shortAnswerKeywords?: string[]; // keywords that must appear for auto-pass
}

export interface Quiz {
  id: string;
  title: string;
  mins: number;
  passingScore: number; // default 80
  questions: QuizQuestion[];
}

export interface QuizResult {
  quizId: string;
  score: number;
  passed: boolean;
  answers: Record<string, string | number | number[]>;
  submittedAt: string;
}

export type AssignmentType = 'research' | 'typed_project' | 'pdf_submission' | 'file_upload' | 'long_form';

export interface Assignment {
  id: string;
  title: string;
  type: AssignmentType;
  due: string;
  timeEst: string;
  instructions: string;
  rubric?: string[];
  status: 'not_started' | 'pending' | 'submitted' | 'graded';
  grade?: string;
  feedback?: string;
  submission?: string; // typed text or URL
  submittedFileUrl?: string;
  pdfUrl?: string;
}

export interface Exam {
  id: string;
  title: string;
  duration: number; // mins
  questionsCount: number;
  passingScore: number;
  date: string;
  status: 'upcoming' | 'scheduled' | 'passed' | 'failed';
  attempts: number;
  attemptsUsed: number;
  score?: number;
  questions?: any[];
}

export interface Certification {
  id: string;
  title: string;
  requirement: string;
  issued: boolean;
  issueDate?: string;
  score?: number;
  icon: string;
  color: string;
}

export interface CourseModule {
  id: string;
  title: string;
  done: boolean;
  active: boolean;
  locked: boolean;
  lessons: Lesson[];
  quiz?: Quiz;
  quizResult?: QuizResult;
  project?: Project;
}

export interface CourseLevel {
  id: string;
  name: string; // e.g., "Level 1"
  description: string;
  locked?: boolean;
  modules: CourseModule[];
  assignments: Assignment[];
  projects: Project[];
  exams: Exam[];
  certification?: Certification;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  price: string;
  coinCost?: number;
  duration: string;
  lessonsCount: number;
  icon: string;
  color: string;
  coverImage?: string;
  pdfSyllabus?: string;
  liveMeetLink?: string;
  enrolled: number;
  rating: number;
  instructor: string;
  levels: CourseLevel[];
}

export const INITIAL_COURSES: Course[] = [];
