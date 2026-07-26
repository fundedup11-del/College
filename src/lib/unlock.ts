/**
 * Pure sequential-unlocking computation.
 *
 * Given an ordered course structure and the student's passed exams, computes whether
 * each level/module/lesson is locked and why. Lesson `done` flags are supplied by the
 * caller (derived from persisted progress).
 *
 * Rules:
 * - The first level is unlocked. A later level unlocks only when the previous level is
 *   complete AND, if it declares `unlockExamId`, that exam has been passed.
 * - The first module of an unlocked level is unlocked; later modules unlock when the
 *   previous module is complete (all lessons done and quiz passed if present).
 * - The first lesson of an unlocked module is unlocked; later lessons unlock when the
 *   previous lesson is done.
 * - A level/module flagged `alwaysUnlocked` bypasses gating.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.6
 */

export interface ULesson {
  id: string;
  done: boolean;
}
export interface UModule {
  id: string;
  alwaysUnlocked?: boolean;
  hasQuiz: boolean;
  quizPassed: boolean;
  lessons: ULesson[];
}
export interface ULevel {
  id: string;
  alwaysUnlocked?: boolean;
  unlockExamId?: string | null;
  modules: UModule[];
}

export interface LockInfo {
  locked: boolean;
  reason?: string;
}
export interface UnlockState {
  levels: Record<string, LockInfo>;
  modules: Record<string, LockInfo>;
  lessons: Record<string, LockInfo>;
}

function moduleComplete(m: UModule): boolean {
  const lessonsDone = m.lessons.length > 0 && m.lessons.every((l) => l.done);
  const quizOk = !m.hasQuiz || m.quizPassed;
  return lessonsDone && quizOk;
}

function levelComplete(l: ULevel): boolean {
  return l.modules.length > 0 && l.modules.every(moduleComplete);
}

export function computeUnlockState(
  levels: ULevel[],
  passedExams: string[]
): UnlockState {
  const state: UnlockState = { levels: {}, modules: {}, lessons: {} };

  levels.forEach((level, li) => {
    let levelLocked = false;
    let levelReason: string | undefined;

    if (!level.alwaysUnlocked && li > 0) {
      const prev = levels[li - 1];
      if (!levelComplete(prev)) {
        levelLocked = true;
        levelReason = "Complete the previous level to unlock this one.";
      } else if (level.unlockExamId && !passedExams.includes(level.unlockExamId)) {
        levelLocked = true;
        levelReason = "Pass the required exam to unlock this level.";
      }
    }
    state.levels[level.id] = { locked: levelLocked, reason: levelReason };

    level.modules.forEach((mod, mi) => {
      let modLocked = levelLocked;
      let modReason: string | undefined = levelLocked ? levelReason : undefined;

      if (!modLocked && !mod.alwaysUnlocked && mi > 0) {
        const prevMod = level.modules[mi - 1];
        if (!moduleComplete(prevMod)) {
          modLocked = true;
          modReason = "Complete the previous module to unlock this one.";
        }
      }
      state.modules[mod.id] = { locked: modLocked, reason: modReason };

      mod.lessons.forEach((lesson, lsi) => {
        let lessonLocked = modLocked;
        let lessonReason: string | undefined = modLocked ? modReason : undefined;

        if (!lessonLocked && !mod.alwaysUnlocked && lsi > 0) {
          const prevLesson = mod.lessons[lsi - 1];
          if (!prevLesson.done) {
            lessonLocked = true;
            lessonReason = "Complete the previous lesson to unlock this one.";
          }
        }
        state.lessons[lesson.id] = { locked: lessonLocked, reason: lessonReason };
      });
    });
  });

  return state;
}
