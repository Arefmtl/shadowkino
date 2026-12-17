import { describe, expect, it } from "vitest";
import {
  CEFR_LEVELS,
  LESSON_CATEGORIES,
  LessonSchema,
  LessonSummarySchema,
} from "@/core/types/lesson";
import {
  getAllLessons,
  getLessonById,
  getLessonsByCategory,
  getLessonsByLevel,
  getLessonSummaries,
} from "../lessons";

describe("curated real-synced lessons", () => {
  it("validates all bundled lessons and summaries against schemas and covers all 9 categories and 6 CEFR levels", () => {
    const summaries = getLessonSummaries();
    expect(summaries.length).toBeGreaterThanOrEqual(140);
    for (const summary of summaries) {
      LessonSummarySchema.parse(summary);
    }

    const summaryById = new Map(summaries.map((s) => [s.id, s]));
    const lessons = getAllLessons();
    expect(lessons.length).toBe(summaries.length);

    const seenCategories = new Set<string>();

    for (const lesson of lessons) {
      const parsed = LessonSchema.parse(lesson);
      expect(parsed.targetLang).toBe("en");
      expect(parsed.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(summaryById.get(parsed.id)?.segmentCount).toBe(
        parsed.segments.length
      );
      seenCategories.add(parsed.category);

      let prevEnd = 0;
      for (const seg of parsed.segments) {
        expect(seg.end).toBeGreaterThan(seg.start);
        expect(seg.start).toBeGreaterThanOrEqual(prevEnd);
        expect(typeof seg.translations.fa).toBe("string");
        expect(seg.text).not.toContain("|");
        expect(seg.text).not.toMatch(/\[[^\]]+\]/);
        expect(seg.text).not.toMatch(/[♪♫]/);
        expect(seg.text).not.toMatch(
          /\((?:music|applause|laughter|screaming|cheering)\)/i
        );
        expect(seg.text).not.toMatch(/!{3,}/);
        prevEnd = seg.end;
      }
    }

    for (const category of LESSON_CATEGORIES) {
      expect(seenCategories.has(category)).toBe(true);
      expect(getLessonsByCategory(category).length).toBeGreaterThanOrEqual(1);
    }

    for (const level of CEFR_LEVELS) {
      expect(getLessonsByLevel(level).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("finds lessons by id and CEFR level", () => {
    expect(getLessonById("optimistic-nihilism")?.level).toBe("B2");
    expect(getLessonById("ed-sheeran-perfect")?.level).toBe("A2");
    expect(getLessonById("non-existent-id")).toBeUndefined();
    expect(getLessonsByLevel("B1").length).toBeGreaterThanOrEqual(1);
  });
});
