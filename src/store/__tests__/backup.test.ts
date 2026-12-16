import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { clearAllLocalData, exportBackup, importBackup } from "../backup";
import { createKinoTypeDB, type KinoTypeDB } from "../db";
import { DEFAULT_PREFERENCES, type PreferencesData } from "../preferences";

const createdDbs: KinoTypeDB[] = [];

function makeTestDb(suffix: string): KinoTypeDB {
  const instance = createKinoTypeDB(`kinotype-test-${suffix}-${Date.now()}`);
  createdDbs.push(instance);
  return instance;
}

afterEach(async () => {
  for (const instance of createdDbs.splice(0)) {
    await instance.delete();
  }
});

describe("local backup round-trip", () => {
  it("exports, clears, and restores all IndexedDB tables and preferences", async () => {
    const db = makeTestDb("roundtrip");
    const prefs: PreferencesData = {
      ...DEFAULT_PREFERENCES,
      aiApiKey: "secret-test-key",
      theme: "dark",
      accent: "teal",
      practiceFont: "JetBrains Mono",
      showTranslation: false,
    };

    await db.favorites.put({ lessonId: "boom-de-yada", addedAt: 1000 });
    await db.progress.put({
      lessonId: "boom-de-yada",
      lastSegmentIndex: 3,
      completedSegments: [1, 2],
      bestWpm: 68,
      bestAccuracy: 97.5,
      updatedAt: 2000,
    });
    await db.sessions.add({
      lessonId: "boom-de-yada",
      mode: "type",
      wpm: 68,
      accuracy: 97.5,
      durationSec: 45,
      completedAt: 3000,
    });
    await db.aiCache.put({
      key: "boom-de-yada:1:fa",
      locale: "fa",
      payloadJson: '{"chunks":[]}',
      createdAt: 4000,
    });

    const json = await exportBackup(db, prefs);

    await clearAllLocalData(db);
    expect(await db.favorites.count()).toBe(0);
    expect(await db.progress.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.aiCache.count()).toBe(0);

    const restored = await importBackup(db, json);
    // The API key must never be written to backup files.
    expect(json).not.toContain("secret-test-key");
    expect(restored.preferences).toEqual({ ...prefs, aiApiKey: "" });
    expect(restored.counts).toEqual({
      favorites: 1,
      progress: 1,
      sessions: 1,
      aiCache: 1,
    });

    expect((await db.favorites.get("boom-de-yada"))?.addedAt).toBe(1000);
    expect((await db.progress.get("boom-de-yada"))?.bestWpm).toBe(68);
    expect(await db.sessions.count()).toBe(1);
    expect((await db.aiCache.get("boom-de-yada:1:fa"))?.locale).toBe("fa");
  });

  it("rejects malformed JSON or invalid schema versions", async () => {
    const db = makeTestDb("invalid");
    await expect(importBackup(db, "{not valid json")).rejects.toThrow();
    await expect(
      importBackup(db, JSON.stringify({ schemaVersion: 99 }))
    ).rejects.toThrow();
  });

  it("migrates legacy backups with displayMode='default' to 'wide'", async () => {
    const db = makeTestDb("legacy");
    const legacyBackup = {
      schemaVersion: 1,
      exportedAt: "2026-12-16T00:00:00.000Z",
      preferences: {
        theme: "light",
        accent: "indigo",
        practiceFont: "Inter",
        showTranslation: true,
        showAiExplainButton: true,
        autoReplay: 0,
        displayMode: "default",
      },
      favorites: [],
      progress: [],
      sessions: [],
      aiCache: [],
    };

    const restored = await importBackup(db, JSON.stringify(legacyBackup));
    expect(restored.preferences.displayMode).toBe("wide");
    expect(restored.preferences.aiProvider).toBe("none");
  });
});
