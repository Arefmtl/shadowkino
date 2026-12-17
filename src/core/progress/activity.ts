import type { ActivityRecord, PracticeSessionRecord } from "@/store/db";

export const HEATMAP_WEEKS = 12;

export interface ActivityDayCell {
  dateKey: string;
  /** Local timestamp at noon of that day. */
  timestamp: number;
  segments: number;
  sessions: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

export interface ActivityStats {
  currentStreak: number;
  longestStreak: number;
  todaySegments: number;
  todayGoalPct: number;
  totalActiveDays: number;
  /** Columns are weeks (oldest first); rows are weekdays Mon..Sun. */
  weeks: ActivityDayCell[][];
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(timestampMs: number, days: number): number {
  const d = new Date(timestampMs);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function noonOf(timestampMs: number): number {
  const d = new Date(timestampMs);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
}

export function intensityLevel(segments: number, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (segments <= 0) return 0;
  const ratio = segments / Math.max(1, goal);
  if (ratio >= 1) return 4;
  if (ratio >= 0.7) return 3;
  if (ratio >= 0.4) return 2;
  return 1;
}

/**
 * Aggregates daily activity into streaks, today's goal progress, and a
 * 12-week Monday-first heatmap grid.
 */
export function computeActivityStats(
  activity: Pick<ActivityRecord, "dateKey" | "segments">[],
  sessions: Pick<PracticeSessionRecord, "completedAt">[],
  dailyGoal: number,
  nowMs: number = Date.now()
): ActivityStats {
  const segmentsByDay = new Map<string, number>();
  for (const row of activity) {
    segmentsByDay.set(
      row.dateKey,
      (segmentsByDay.get(row.dateKey) ?? 0) + row.segments
    );
  }
  const sessionsByDay = new Map<string, number>();
  for (const s of sessions) {
    const key = toLocalDateKey(s.completedAt);
    sessionsByDay.set(key, (sessionsByDay.get(key) ?? 0) + 1);
  }

  const activeDays = new Set<string>();
  for (const [key, n] of segmentsByDay) if (n > 0) activeDays.add(key);
  for (const key of sessionsByDay.keys()) activeDays.add(key);

  const today = noonOf(nowMs);
  const todayKey = toLocalDateKey(today);

  // Current streak: consecutive active days ending today (or yesterday).
  let currentStreak = 0;
  let cursor = activeDays.has(todayKey) ? today : addDays(today, -1);
  while (activeDays.has(toLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across the whole history.
  const sortedKeys = [...activeDays].sort();
  let longestStreak = 0;
  let run = 0;
  let prevTs: number | null = null;
  for (const key of sortedKeys) {
    const [y, m, d] = key.split("-").map(Number);
    const ts = new Date(y, m - 1, d, 12).getTime();
    if (prevTs !== null && toLocalDateKey(addDays(prevTs, 1)) === key) run += 1;
    else run = 1;
    longestStreak = Math.max(longestStreak, run);
    prevTs = ts;
  }

  const todaySegments = segmentsByDay.get(todayKey) ?? 0;
  const todayGoalPct = Math.min(
    100,
    Math.round((todaySegments / Math.max(1, dailyGoal)) * 100)
  );

  // Heatmap: end on the Sunday of the current week, go back HEATMAP_WEEKS.
  const todayDow = (new Date(today).getDay() + 6) % 7; // Mon=0..Sun=6
  const gridEnd = addDays(today, 6 - todayDow);
  const gridStart = addDays(gridEnd, -(HEATMAP_WEEKS * 7 - 1));
  const weeks: ActivityDayCell[][] = [];
  for (let w = 0; w < HEATMAP_WEEKS; w += 1) {
    const col: ActivityDayCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const ts = addDays(gridStart, w * 7 + d);
      const key = toLocalDateKey(ts);
      const segments = segmentsByDay.get(key) ?? 0;
      const sessionCount = sessionsByDay.get(key) ?? 0;
      const effective = segments > 0 ? segments : sessionCount > 0 ? 1 : 0;
      col.push({
        dateKey: key,
        timestamp: ts,
        segments,
        sessions: sessionCount,
        level: intensityLevel(effective, dailyGoal),
        isToday: key === todayKey,
        isFuture: ts > today,
      });
    }
    weeks.push(col);
  }

  return {
    currentStreak,
    longestStreak,
    todaySegments,
    todayGoalPct,
    totalActiveDays: activeDays.size,
    weeks,
  };
}
