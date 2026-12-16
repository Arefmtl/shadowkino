import fs from "node:fs";
import path from "node:path";
import lessonsIndexRaw from "../../content/lessons-index.json";
import {
  LessonSchema,
  LessonSummarySchema,
  type CefrLevel,
  type Lesson,
  type LessonCategory,
  type LessonSummary,
} from "@/core/types/lesson";

const LESSONS_DIR = path.join(process.cwd(), "content", "lessons");

const lessonSummaries: LessonSummary[] = (lessonsIndexRaw as unknown[]).map(
  (entry) => LessonSummarySchema.parse(entry)
);

const lessonCache = new Map<string, Lesson>();

/**
 * Returns lightweight metadata for all available bilingual lessons without
 * reading segment payloads into React Server Component props.
 */
export function getLessonSummaries(): LessonSummary[] {
  return lessonSummaries;
}

/**
 * Loads and validates a single full lesson payload by ID from disk,
 * caching parsed results in memory across server requests.
 */
export function getLessonById(id: string): Lesson | undefined {
  if (!/^[a-z0-9-]+$/.test(id)) {
    return undefined;
  }

  const cached = lessonCache.get(id);
  if (cached) {
    return cached;
  }

  const filePath = path.join(LESSONS_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) {
    return undefined;
  }

  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
  const parsed = LessonSchema.parse(raw);
  lessonCache.set(id, parsed);
  return parsed;
}

/**
 * Loads every lesson payload in catalog order. Intended mainly for tests,
 * validation scripts, and small batch helpers.
 */
export function getAllLessons(): Lesson[] {
  const result: Lesson[] = [];
  for (const summary of lessonSummaries) {
    const lesson = getLessonById(summary.id);
    if (lesson) {
      result.push(lesson);
    }
  }
  return result;
}

export function getLessonsByLevel(level: CefrLevel): LessonSummary[] {
  return lessonSummaries.filter((lesson) => lesson.level === level);
}

export function getLessonsByCategory(category: LessonCategory): LessonSummary[] {
  return lessonSummaries.filter((lesson) => lesson.category === category);
}
