import { z } from "zod";
import { ERROR_SOUND_PACKS, KEY_SOUND_PACKS } from "@/core/audio/soundEngine";
import { DisplayModeSchema, PracticeModeSchema } from "@/core/types/lesson";
import type { KinoTypeDB } from "./db";
import {
  ACCENT_COLORS,
  AI_PROVIDERS,
  type PreferencesData,
} from "./preferences";

const PreferencesBackupSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  accent: z.enum(ACCENT_COLORS),
  practiceFont: z.string().min(1),
  showTranslation: z.boolean(),
  showAiExplainButton: z.boolean(),
  autoReplay: z.union([
    z.literal(0),
    z.literal(2),
    z.literal(5),
    z.literal(10),
  ]),
  displayMode: z.preprocess(
    (val) => (val === "default" ? "wide" : val),
    DisplayModeSchema
  ),
  wordsToType: z
    .enum(["all", "moderate", "light", "first-letters"])
    .default("all"),
  skipPunctuation: z.boolean().default(false),
  blurUpcoming: z.boolean().default(true),
  playbackRate: z.number().min(0.25).max(2).default(1),
  keySound: z.enum(KEY_SOUND_PACKS).default("soft"),
  errorSound: z.enum(ERROR_SOUND_PACKS).default("soft-buzz"),
  customFonts: z.array(z.string().min(1)).default([]),
  ttsVoiceURI: z.string().default(""),
  aiProvider: z.enum(AI_PROVIDERS).default("none"),
  aiApiKey: z.string().default(""),
  aiModel: z.string().default(""),
  aiBaseUrl: z.string().default("http://localhost:11434/v1"),
});

const FavoriteRecordSchema = z.object({
  lessonId: z.string().min(1),
  addedAt: z.number().nonnegative(),
});

const LessonProgressRecordSchema = z.object({
  lessonId: z.string().min(1),
  lastSegmentIndex: z.number().int().nonnegative(),
  completedSegments: z.array(z.number().int().nonnegative()),
  bestWpm: z.number().nonnegative(),
  bestAccuracy: z.number().min(0).max(100),
  updatedAt: z.number().nonnegative(),
});

const PracticeSessionRecordSchema = z.object({
  id: z.number().int().positive().optional(),
  lessonId: z.string().min(1),
  mode: PracticeModeSchema,
  wpm: z.number().nonnegative(),
  accuracy: z.number().min(0).max(100),
  durationSec: z.number().nonnegative(),
  completedAt: z.number().nonnegative(),
});

const AiCacheRecordSchema = z.object({
  key: z.string().min(1),
  locale: z.enum(["fa", "en"]),
  payloadJson: z.string(),
  createdAt: z.number().nonnegative(),
});

export const BackupPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(1),
  preferences: PreferencesBackupSchema,
  favorites: z.array(FavoriteRecordSchema),
  progress: z.array(LessonProgressRecordSchema),
  sessions: z.array(PracticeSessionRecordSchema),
  aiCache: z.array(AiCacheRecordSchema),
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

export interface ImportBackupResult {
  preferences: PreferencesData;
  counts: {
    favorites: number;
    progress: number;
    sessions: number;
    aiCache: number;
  };
}

/**
 * Serializes all local IndexedDB records and preferences into a formatted JSON backup string.
 */
export async function exportBackup(
  database: KinoTypeDB,
  preferences: PreferencesData
): Promise<string> {
  const [favorites, progress, sessions, aiCache] = await Promise.all([
    database.favorites.toArray(),
    database.progress.toArray(),
    database.sessions.toArray(),
    database.aiCache.toArray(),
  ]);

  const payload: BackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    // Never write the API key into a file users may share.
    preferences: { ...preferences, aiApiKey: "" },
    favorites,
    progress,
    sessions,
    aiCache,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Validates a JSON backup string and atomically restores all IndexedDB tables.
 */
export async function importBackup(
  database: KinoTypeDB,
  rawJson: string
): Promise<ImportBackupResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON syntax in backup file.");
  }

  const data = BackupPayloadSchema.parse(parsed);

  await database.transaction(
    "rw",
    database.favorites,
    database.progress,
    database.sessions,
    database.aiCache,
    async () => {
      await Promise.all([
        database.favorites.clear(),
        database.progress.clear(),
        database.sessions.clear(),
        database.aiCache.clear(),
      ]);

      if (data.favorites.length > 0) {
        await database.favorites.bulkPut(data.favorites);
      }
      if (data.progress.length > 0) {
        await database.progress.bulkPut(data.progress);
      }
      if (data.sessions.length > 0) {
        await database.sessions.bulkPut(data.sessions);
      }
      if (data.aiCache.length > 0) {
        await database.aiCache.bulkPut(data.aiCache);
      }
    }
  );

  return {
    preferences: data.preferences,
    counts: {
      favorites: data.favorites.length,
      progress: data.progress.length,
      sessions: data.sessions.length,
      aiCache: data.aiCache.length,
    },
  };
}

/**
 * Clears all user records from the local IndexedDB database.
 */
export async function clearAllLocalData(database: KinoTypeDB): Promise<void> {
  await database.transaction(
    "rw",
    [
      database.favorites,
      database.progress,
      database.sessions,
      database.aiCache,
      database.customLessons,
      database.mediaBlobs,
    ],
    async () => {
      await Promise.all([
        database.favorites.clear(),
        database.progress.clear(),
        database.sessions.clear(),
        database.aiCache.clear(),
        database.customLessons.clear(),
        database.mediaBlobs.clear(),
      ]);
    }
  );
}
