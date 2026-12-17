import Dexie, { type EntityTable } from "dexie";
import type {
  Lesson,
  LessonSourceType,
  PracticeMode,
} from "@/core/types/lesson";

export interface FavoriteRecord {
  lessonId: string;
  addedAt: number;
}

export interface LessonProgressRecord {
  lessonId: string;
  lastSegmentIndex: number;
  completedSegments: number[];
  bestWpm: number;
  bestAccuracy: number;
  updatedAt: number;
}

export interface PracticeSessionRecord {
  id?: number;
  lessonId: string;
  mode: PracticeMode;
  wpm: number;
  accuracy: number;
  durationSec: number;
  completedAt: number;
}

export interface AiCacheRecord {
  key: string;
  locale: "fa" | "en";
  payloadJson: string;
  createdAt: number;
}

export interface CustomLessonRecord extends Lesson {
  sourceType: LessonSourceType;
  isCustom: true;
  hasStoredBlob: boolean;
  syncOffsetSec: number;
  createdAt: number;
  updatedAt: number;
}

export interface MediaBlobRecord {
  lessonId: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
}

export interface VocabRecord {
  /** Normalized lowercase word (primary key). */
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  noteFa: string;
  contextSentence: string;
  lessonId: string;
  lessonTitle: string;
  segmentIndex: number;
  addedAt: number;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  dueAt: number;
}

export interface MistakeRecord {
  /** `${lessonId}:${segmentIndex}` */
  key: string;
  lessonId: string;
  segmentIndex: number;
  sentence: string;
  wrongCount: number;
  hintCount: number;
  updatedAt: number;
}

export interface ActivityRecord {
  /** Local calendar day, `YYYY-MM-DD`. */
  dateKey: string;
  /** Segments completed that day. */
  segments: number;
  updatedAt: number;
}

export class KinoTypeDB extends Dexie {
  favorites!: EntityTable<FavoriteRecord, "lessonId">;
  progress!: EntityTable<LessonProgressRecord, "lessonId">;
  sessions!: EntityTable<PracticeSessionRecord, "id">;
  aiCache!: EntityTable<AiCacheRecord, "key">;
  customLessons!: EntityTable<CustomLessonRecord, "id">;
  mediaBlobs!: EntityTable<MediaBlobRecord, "lessonId">;
  vocab!: EntityTable<VocabRecord, "id">;
  mistakes!: EntityTable<MistakeRecord, "key">;
  activity!: EntityTable<ActivityRecord, "dateKey">;

  constructor(name = "kinotype-db") {
    super(name);
    this.version(1).stores({
      favorites: "lessonId, addedAt",
      progress: "lessonId, updatedAt",
      sessions: "++id, lessonId, completedAt",
      aiCache: "key, createdAt",
    });
    this.version(2).stores({
      favorites: "lessonId, addedAt",
      progress: "lessonId, updatedAt",
      sessions: "++id, lessonId, completedAt",
      aiCache: "key, createdAt",
      customLessons: "id, createdAt, updatedAt",
      mediaBlobs: "lessonId, savedAt",
    });
    this.version(3).stores({
      favorites: "lessonId, addedAt",
      progress: "lessonId, updatedAt",
      sessions: "++id, lessonId, completedAt",
      aiCache: "key, createdAt",
      customLessons: "id, createdAt, updatedAt",
      mediaBlobs: "lessonId, savedAt",
      vocab: "id, lessonId, dueAt, addedAt",
      mistakes: "key, lessonId, updatedAt",
      activity: "dateKey, updatedAt",
    });
  }
}

export function createKinoTypeDB(name: string): KinoTypeDB {
  return new KinoTypeDB(name);
}

let browserDb: KinoTypeDB | null = null;

/**
 * Returns the browser-scoped IndexedDB instance, or null during SSR.
 */
export function getDb(): KinoTypeDB | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!browserDb) {
    browserDb = new KinoTypeDB();
  }
  return browserDb;
}
