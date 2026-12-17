export type ReviewGrade = "again" | "hard" | "good" | "easy";

export interface SrsState {
  reps: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  dueAt: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const AGAIN_DELAY_MS = 10 * 60 * 1000;
export const MIN_EASE_FACTOR = 1.3;
export const INITIAL_EASE_FACTOR = 2.5;
/** Interval (days) at/after which a word is considered mastered. */
export const MASTERED_INTERVAL_DAYS = 21;

export function createInitialSrsState(nowMs: number = Date.now()): SrsState {
  return {
    reps: 0,
    intervalDays: 0,
    easeFactor: INITIAL_EASE_FACTOR,
    lapses: 0,
    dueAt: nowMs,
  };
}

/**
 * SM-2 style scheduler with four grades.
 * - again: lapse, relearn in 10 minutes
 * - hard: slower growth, ease decreases
 * - good: standard growth
 * - easy: faster growth, ease increases
 */
export function scheduleNextReview(
  state: SrsState,
  grade: ReviewGrade,
  nowMs: number = Date.now()
): SrsState {
  if (grade === "again") {
    return {
      reps: 0,
      intervalDays: 0,
      easeFactor: Math.max(MIN_EASE_FACTOR, state.easeFactor - 0.2),
      lapses: state.lapses + 1,
      dueAt: nowMs + AGAIN_DELAY_MS,
    };
  }

  let ease = state.easeFactor;
  let interval: number;

  if (state.reps === 0) {
    interval = grade === "easy" ? 4 : grade === "hard" ? 1 : 1;
    if (grade === "good") interval = 1;
  } else if (state.reps === 1) {
    interval = grade === "easy" ? 8 : grade === "hard" ? 3 : 6;
  } else {
    const base = Math.max(1, state.intervalDays);
    if (grade === "hard") interval = base * 1.2;
    else if (grade === "good") interval = base * ease;
    else interval = base * ease * 1.3;
  }

  if (grade === "hard") ease -= 0.15;
  if (grade === "easy") ease += 0.15;
  ease = Math.max(MIN_EASE_FACTOR, Number(ease.toFixed(2)));
  interval = Math.max(1, Math.round(interval));

  return {
    reps: state.reps + 1,
    intervalDays: interval,
    easeFactor: ease,
    lapses: state.lapses,
    dueAt: nowMs + interval * DAY_MS,
  };
}

export function isDueForReview(
  state: Pick<SrsState, "dueAt">,
  nowMs: number = Date.now()
): boolean {
  return state.dueAt <= nowMs;
}

export function isMastered(state: Pick<SrsState, "intervalDays">): boolean {
  return state.intervalDays >= MASTERED_INTERVAL_DAYS;
}
