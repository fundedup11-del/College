import { describe, it, expect } from "vitest";
import {
  mapLesson,
  mapQuizQuestion,
  mapQuiz,
  mapExam,
  mapCertification,
} from "./curriculum";
import type {
  LessonRow,
  QuizQuestionRow,
  QuizRow,
  ExamRow,
  CourseCertificationRow,
} from "@/lib/types/db";

describe("mapLesson", () => {
  const row: LessonRow = {
    id: "l1",
    module_id: "m1",
    title: "Intro",
    mins: 12,
    lesson_order: 0,
    video_url: "https://v",
    pdf_url: null,
    image_url: null,
    content: "hello",
    is_preview: false,
    transcript: null,
  };

  it("maps snake_case columns to the camelCase domain shape", () => {
    const lesson = mapLesson(row, []);
    expect(lesson).toMatchObject({
      id: "l1",
      title: "Intro",
      mins: 12,
      videoUrl: "https://v",
      content: "hello",
      done: false,
    });
    expect(lesson.pdfUrl).toBeUndefined();
  });

  it("marks the lesson done when its id is in completedLessons", () => {
    expect(mapLesson(row, ["l1"]).done).toBe(true);
    expect(mapLesson(row, ["other"]).done).toBe(false);
  });

  it("defaults a null mins to 0", () => {
    expect(mapLesson({ ...row, mins: null }, []).mins).toBe(0);
  });
});

describe("mapQuizQuestion", () => {
  it("maps options_json and correct_answer_idx", () => {
    const qq: QuizQuestionRow = {
      id: "q1",
      quiz_id: "qz1",
      type: "multiple_choice",
      question: "2+2?",
      options_json: ["3", "4"],
      correct_answer_idx: 1,
      question_order: 0,
    };
    expect(mapQuizQuestion(qq)).toEqual({
      id: "q1",
      type: "multiple_choice",
      question: "2+2?",
      options: ["3", "4"],
      correctAnswer: 1,
    });
  });

  it("defaults a null type to multiple_choice and undefined options", () => {
    const qq: QuizQuestionRow = {
      id: "q2",
      quiz_id: "qz1",
      type: null,
      question: "open?",
      options_json: null,
      correct_answer_idx: null,
      question_order: 1,
    };
    const mapped = mapQuizQuestion(qq);
    expect(mapped.type).toBe("multiple_choice");
    expect(mapped.options).toBeUndefined();
    expect(mapped.correctAnswer).toBeUndefined();
  });
});

describe("mapQuiz", () => {
  it("maps quiz fields and nested questions in order", () => {
    const quiz: QuizRow = { id: "qz1", module_id: "m1", title: "Quiz", mins: 5, passing_score: 70 };
    const questions: QuizQuestionRow[] = [
      { id: "a", quiz_id: "qz1", type: "true_false", question: "T?", options_json: ["T", "F"], correct_answer_idx: 0, question_order: 0 },
      { id: "b", quiz_id: "qz1", type: "true_false", question: "F?", options_json: ["T", "F"], correct_answer_idx: 1, question_order: 1 },
    ];
    const mapped = mapQuiz(quiz, questions);
    expect(mapped.passingScore).toBe(70);
    expect(mapped.questions.map((q) => q.id)).toEqual(["a", "b"]);
  });

  it("defaults a null passing_score to 80", () => {
    const quiz: QuizRow = { id: "qz2", module_id: "m1", title: "Quiz", mins: null, passing_score: null };
    expect(mapQuiz(quiz, []).passingScore).toBe(80);
  });
});

describe("mapExam", () => {
  const exam: ExamRow = {
    id: "e1",
    level_id: "lv1",
    title: "Final",
    duration_mins: 60,
    questions_count: 40,
    passing_score: 80,
    date_str: "Jun 25",
    attempts_allowed: 3,
  };

  it("derives status and attemptsUsed from passedExams", () => {
    expect(mapExam(exam, ["e1"])).toMatchObject({ status: "passed", attemptsUsed: 1 });
    expect(mapExam(exam, [])).toMatchObject({ status: "upcoming", attemptsUsed: 0 });
  });
});

describe("mapCertification", () => {
  it("maps fields and reflects the issued flag", () => {
    const cert: CourseCertificationRow = {
      id: "c1",
      level_id: "lv1",
      title: "Level 1 Cert",
      requirement: "Pass all exams",
      icon: "Award",
      color: "#fff",
    };
    expect(mapCertification(cert, true)).toEqual({
      id: "c1",
      title: "Level 1 Cert",
      requirement: "Pass all exams",
      issued: true,
      icon: "Award",
      color: "#fff",
    });
    expect(mapCertification(cert, false).issued).toBe(false);
  });
});
