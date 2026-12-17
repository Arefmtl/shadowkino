import { describe, expect, it } from "vitest";
import {
  createInitialSrsState,
  isDueForReview,
  isMastered,
  MIN_EASE_FACTOR,
  scheduleNextReview,
} from "../sm2";

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

describe("sm2", () => {
  it("creates a due initial state", () => {
    const s = createInitialSrsState(NOW);
    expect(s.reps).toBe(0);
    expect(s.easeFactor).toBe(2.5);
    expect(isDueForReview(s, NOW)).toBe(true);
  });

  it("schedules first good review in 1 day then 6 days", () => {
    const first = scheduleNextReview(createInitialSrsState(NOW), "good", NOW);
    expect(first.intervalDays).toBe(1);
    expect(first.dueAt).toBe(NOW + DAY);
    const second = scheduleNextReview(first, "good", NOW);
    expect(second.intervalDays).toBe(6);
    const third = scheduleNextReview(second, "good", NOW);
    expect(third.intervalDays).toBe(15);
  });

  it("easy grows faster and hard grows slower than good", () => {
    let base = scheduleNextReview(createInitialSrsState(NOW), "good", NOW);
    base = scheduleNextReview(base, "good", NOW);
    const easy = scheduleNextReview(base, "easy", NOW);
    const good = scheduleNextReview(base, "good", NOW);
    const hard = scheduleNextReview(base, "hard", NOW);
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays);
    expect(good.intervalDays).toBeGreaterThan(hard.intervalDays);
    expect(easy.easeFactor).toBeGreaterThan(base.easeFactor);
    expect(hard.easeFactor).toBeLessThan(base.easeFactor);
  });

  it("again records a lapse and relearns in 10 minutes", () => {
    let s = scheduleNextReview(createInitialSrsState(NOW), "good", NOW);
    s = scheduleNextReview(s, "again", NOW);
    expect(s.reps).toBe(0);
    expect(s.lapses).toBe(1);
    expect(s.dueAt).toBe(NOW + 10 * 60 * 1000);
    expect(isDueForReview(s, NOW)).toBe(false);
    expect(isDueForReview(s, NOW + 11 * 60 * 1000)).toBe(true);
  });

  it("never drops ease factor below the floor", () => {
    let s = createInitialSrsState(NOW);
    for (let i = 0; i < 30; i += 1) s = scheduleNextReview(s, "again", NOW);
    expect(s.easeFactor).toBe(MIN_EASE_FACTOR);
  });

  it("detects mastered words", () => {
    expect(isMastered({ intervalDays: 21 })).toBe(true);
    expect(isMastered({ intervalDays: 5 })).toBe(false);
  });
});
