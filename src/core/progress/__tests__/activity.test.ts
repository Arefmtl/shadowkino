import { describe, expect, it } from "vitest";
import {
  computeActivityStats,
  HEATMAP_WEEKS,
  intensityLevel,
  toLocalDateKey,
} from "../activity";

const DAY = 24 * 60 * 60 * 1000;
// Noon local time avoids DST/timezone edge cases around midnight.
const NOW = new Date(2026, 11, 17, 12, 0, 0).getTime();

function activity(daysAgo: number, segments: number) {
  const ts = NOW - daysAgo * DAY;
  return { dateKey: toLocalDateKey(ts), segments, updatedAt: ts };
}

describe("activity stats", () => {
  it("formats local date keys", () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe(
      "2026-01-05"
    );
  });

  it("handles empty history", () => {
    const stats = computeActivityStats([], [], 10, NOW);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(0);
    expect(stats.todaySegments).toBe(0);
    expect(stats.todayGoalPct).toBe(0);
    expect(stats.weeks).toHaveLength(HEATMAP_WEEKS);
    expect(stats.weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("counts a streak that includes today", () => {
    const stats = computeActivityStats(
      [activity(0, 5), activity(1, 3), activity(2, 1)],
      [],
      10,
      NOW
    );
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(stats.todayGoalPct).toBe(50);
  });

  it("keeps the streak alive when only yesterday was active", () => {
    const stats = computeActivityStats(
      [activity(1, 4), activity(2, 4)],
      [],
      10,
      NOW
    );
    expect(stats.currentStreak).toBe(2);
    expect(stats.todaySegments).toBe(0);
  });

  it("breaks the streak after a missed day and tracks longest", () => {
    const stats = computeActivityStats(
      [activity(0, 2), activity(3, 2), activity(4, 2), activity(5, 2)],
      [],
      10,
      NOW
    );
    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(3);
  });

  it("caps goal percentage at 100 and uses sessions for active days", () => {
    const stats = computeActivityStats(
      [activity(0, 50)],
      [{ completedAt: NOW - DAY }],
      10,
      NOW
    );
    expect(stats.todayGoalPct).toBe(100);
    expect(stats.currentStreak).toBe(2);
  });

  it("maps intensity levels relative to the goal", () => {
    expect(intensityLevel(0, 10)).toBe(0);
    expect(intensityLevel(1, 10)).toBe(1);
    expect(intensityLevel(5, 10)).toBe(2);
    expect(intensityLevel(8, 10)).toBe(3);
    expect(intensityLevel(10, 10)).toBe(4);
  });

  it("tracks streaks across a year boundary and deduplicates active days", () => {
    const jan1 = new Date(2026, 0, 1, 12, 0, 0).getTime();
    const dec31 = new Date(2025, 11, 31, 12, 0, 0).getTime();
    const stats = computeActivityStats(
      [
        { dateKey: toLocalDateKey(jan1), segments: 3 },
        { dateKey: toLocalDateKey(dec31), segments: 2 },
      ],
      [{ completedAt: jan1 }],
      10,
      jan1
    );
    expect(stats.currentStreak).toBe(2);
    expect(stats.totalActiveDays).toBe(2);

    const cells = stats.weeks.flat();
    expect(cells.filter((c) => c.isToday)).toHaveLength(1);
    expect(cells.some((c) => c.isFuture)).toBe(true);
  });
});
