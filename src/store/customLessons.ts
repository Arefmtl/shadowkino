import type {
  CefrLevel,
  LessonCategory,
  LessonSegment,
  LessonSourceType,
  LessonSummary,
} from "@/core/types/lesson";
import { type CustomLessonRecord, getDb } from "./db";

export const MAX_STORED_BLOB_BYTES = 150 * 1024 * 1024;

// Keeps local File handles playable across SPA navigation even when not stored in IndexedDB
const sessionMediaFiles = new Map<string, File>();

export function createCustomLessonId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `custom-${ts}-${rand}`;
}

export function toLessonSummary(record: CustomLessonRecord): LessonSummary {
  return {
    id: record.id,
    youtubeId: record.youtubeId,
    targetLang: record.targetLang,
    category: record.category,
    level: record.level,
    durationSec: record.durationSec,
    title: record.title,
    channel: record.channel,
    tags: record.tags,
    segmentCount: record.segments.length,
    sourceType: record.sourceType,
    isCustom: true,
    mediaFileName: record.mediaFileName,
    mediaMimeType: record.mediaMimeType,
    hasStoredBlob: record.hasStoredBlob,
    syncOffsetSec: record.syncOffsetSec,
  };
}

export interface SaveCustomLessonInput {
  title: string;
  channel: string;
  category: LessonCategory;
  level: CefrLevel;
  sourceType: LessonSourceType;
  youtubeId?: string;
  durationSec: number;
  segments: LessonSegment[];
  localFile?: File | null;
  persistBlob?: boolean;
}

export async function saveCustomLesson(
  input: SaveCustomLessonInput
): Promise<CustomLessonRecord> {
  const db = getDb();
  if (!db) {
    throw new Error("IndexedDB is unavailable in this environment.");
  }

  const id = createCustomLessonId();
  const now = Date.now();
  const lastSeg = input.segments[input.segments.length - 1];
  const durationSec = Math.max(
    1,
    Math.round(input.durationSec || (lastSeg ? lastSeg.end + 2 : 60))
  );

  let hasStoredBlob = false;
  const file = input.localFile ?? null;

  if (input.sourceType === "local" && file) {
    sessionMediaFiles.set(id, file);
    if (input.persistBlob && file.size <= MAX_STORED_BLOB_BYTES) {
      try {
        await db.mediaBlobs.put({
          lessonId: id,
          blob: file,
          fileName: file.name,
          mimeType: file.type || "video/mp4",
          sizeBytes: file.size,
          savedAt: now,
        });
        hasStoredBlob = true;
      } catch {
        hasStoredBlob = false;
      }
    }
  }

  const record: CustomLessonRecord = {
    id,
    youtubeId:
      input.sourceType === "youtube" && input.youtubeId
        ? input.youtubeId
        : "local-media",
    targetLang: "en",
    category: input.category,
    level: input.level,
    durationSec,
    title: input.title.trim() || "Untitled Lesson",
    channel: input.channel.trim() || "My Video",
    tags: [input.sourceType === "local" ? "local" : "custom", input.category],
    segments: input.segments,
    sourceType: input.sourceType,
    isCustom: true,
    mediaFileName: file?.name,
    mediaMimeType: file?.type || undefined,
    hasStoredBlob,
    syncOffsetSec: 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.customLessons.put(record);
  return record;
}

export async function getCustomLessonById(
  id: string
): Promise<CustomLessonRecord | undefined> {
  const db = getDb();
  if (!db) return undefined;
  return db.customLessons.get(id);
}

export async function resolveLocalMediaBlob(
  lessonId: string
): Promise<Blob | null> {
  const inMemory = sessionMediaFiles.get(lessonId);
  if (inMemory) return inMemory;

  const db = getDb();
  if (!db) return null;
  const row = await db.mediaBlobs.get(lessonId);
  return row?.blob ?? null;
}

export async function attachLocalMediaFile(
  lessonId: string,
  file: File,
  persistBlob = file.size <= MAX_STORED_BLOB_BYTES
): Promise<void> {
  sessionMediaFiles.set(lessonId, file);
  const db = getDb();
  if (!db) return;

  const now = Date.now();
  let hasStoredBlob = false;
  if (persistBlob && file.size <= MAX_STORED_BLOB_BYTES) {
    try {
      await db.mediaBlobs.put({
        lessonId,
        blob: file,
        fileName: file.name,
        mimeType: file.type || "video/mp4",
        sizeBytes: file.size,
        savedAt: now,
      });
      hasStoredBlob = true;
    } catch {
      hasStoredBlob = false;
    }
  }

  await db.customLessons.update(lessonId, {
    mediaFileName: file.name,
    mediaMimeType: file.type || undefined,
    hasStoredBlob,
    updatedAt: now,
  });
}

export async function updateCustomLessonSyncOffset(
  lessonId: string,
  syncOffsetSec: number
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db.customLessons.update(lessonId, {
    syncOffsetSec: Number(syncOffsetSec.toFixed(2)),
    updatedAt: Date.now(),
  });
}

export async function deleteCustomLesson(lessonId: string): Promise<void> {
  sessionMediaFiles.delete(lessonId);
  const db = getDb();
  if (!db) return;

  await db.transaction(
    "rw",
    db.customLessons,
    db.mediaBlobs,
    db.favorites,
    db.progress,
    async () => {
      await Promise.all([
        db.customLessons.delete(lessonId),
        db.mediaBlobs.delete(lessonId),
        db.favorites.delete(lessonId),
        db.progress.delete(lessonId),
      ]);
    }
  );
}
