import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { computeActivityStats } from "@/core/progress/activity";
import { bumpDailyActivity } from "../activity";
import { createKinoTypeDB, type KinoTypeDB } from "../db";

const createdDbs: KinoTypeDB[] = [];

function makeTestDb(suffix: string): KinoTypeDB {
  const instance = createKinoTypeDB(`kinotype-activity-test-${suffix}-${Date.now()}`);
  createdDbs.push(instance);
  return instance;
}

afterEach(async () => {
  for (const instance of createdDbs.splice(0)) {
    await instance.delete();
  }
});

const DAY = 24 * 60 * 60 * 1000;
const NOON = new Date(2026, 11, 17, 12, 0, 0).getTime();

describe("daily activity store", () => {
  it("creates, increments, and separates calendar days", async () => {
    const db = makeTestDb("bump");

    await bumpDailyActivity(1, db, NOON);
    await bumpDailyActivity(3, db, NOON + 60_000);
    await bumpDailyActivity(2, db, NOON - DAY);

    expect(await db.activity.count()).toBe(2);
    expect((await db.activity.get("2026-12-17"))?.segments).toBe(4);
    expect((await db.activity.get("2026-12-16"))?.segments).toBe(2);
  });

  it("integrates with computeActivityStats across consecutive days", async () => {
    const db = makeTestDb("streak");

    await bumpDailyActivity(5, db, NOON);
    await bumpDailyActivity(4, db, NOON - DAY);
    await bumpDailyActivity(2, db, NOON - 2 * DAY);

    const rows = await db.activity.toArray();
    const stats = computeActivityStats(rows, [], 10, NOON);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(stats.todaySegments).toBe(5);
    expect(stats.todayGoalPct).toBe(50);
  });
});
