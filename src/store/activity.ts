import { toLocalDateKey } from "@/core/progress/activity";
import { getDb, type KinoTypeDB } from "./db";

/** Adds completed segments to today's activity counter. */
export async function bumpDailyActivity(
  segments = 1,
  database: KinoTypeDB | null = getDb(),
  nowMs: number = Date.now()
): Promise<void> {
  if (!database) return;
  const dateKey = toLocalDateKey(nowMs);
  await database.transaction("rw", database.activity, async () => {
    const existing = await database.activity.get(dateKey);
    await database.activity.put({
      dateKey,
      segments: (existing?.segments ?? 0) + segments,
      updatedAt: nowMs,
    });
  });
}
