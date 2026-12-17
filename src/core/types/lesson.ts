import { z } from "zod";

export const UiLocaleSchema = z.enum(["fa", "en"]);
export type UiLocale = z.infer<typeof UiLocaleSchema>;

export const TargetLanguageCodeSchema = z.enum(["en"]);
export type TargetLanguageCode = z.infer<typeof TargetLanguageCodeSchema>;

export const LessonSourceTypeSchema = z.enum(["youtube", "local"]);
export type LessonSourceType = z.infer<typeof LessonSourceTypeSchema>;

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const CefrLevelSchema = z.enum(CEFR_LEVELS);
export type CefrLevel = z.infer<typeof CefrLevelSchema>;

export type DurationBucket = "all" | "short" | "medium" | "standard" | "long";

export function matchesDurationBucket(
  durationSec: number,
  bucket: DurationBucket
): boolean {
  if (bucket === "short") return durationSec < 120;
  if (bucket === "medium") return durationSec >= 120 && durationSec < 300;
  if (bucket === "standard") return durationSec >= 300 && durationSec < 600;
  if (bucket === "long") return durationSec >= 600;
  return true;
}

export const PracticeModeSchema = z.enum([
  "watch",
  "type",
  "fill",
  "arrange",
  "write",
]);
export type PracticeMode = z.infer<typeof PracticeModeSchema>;

export const LESSON_CATEGORIES = [
  "ted-talks",
  "career",
  "science",
  "tech-coding",
  "stories",
  "daily-life",
  "music",
  "movies-tv",
  "interviews",
] as const;

export const LessonCategorySchema = z.enum(LESSON_CATEGORIES);
export type LessonCategory = z.infer<typeof LessonCategorySchema>;

export const DisplayModeSchema = z.enum([
  "wide",
  "split",
  "text-focus",
  "expand",
]);
export type DisplayMode = z.infer<typeof DisplayModeSchema>;

export const LexicalChunkSchema = z.object({
  phrase: z.string().min(1),
  baseForm: z.string().min(1).optional(),
  pos: z.string().min(1),
  meaning: z.string().min(1),
  usage: z.string().min(1).optional(),
});
export type LexicalChunk = z.infer<typeof LexicalChunkSchema>;

export const SegmentExplanationSchema = z.object({
  chunks: z.array(LexicalChunkSchema),
  grammar: z.string().min(1).optional(),
  nuance: z.string().min(1).optional(),
});
export type SegmentExplanation = z.infer<typeof SegmentExplanationSchema>;

export const LessonSegmentSchema = z
  .object({
    id: z.number().int().positive(),
    start: z.number().nonnegative(),
    end: z.number().positive(),
    text: z.string().min(1),
    translations: z
      .object({
        fa: z.string(),
      })
      .catchall(z.string()),
    explain: z
      .object({
        fa: SegmentExplanationSchema.optional(),
        en: SegmentExplanationSchema.optional(),
      })
      .optional(),
  })
  .refine((seg) => seg.end > seg.start, {
    message: "Segment end time must be strictly greater than start time",
  });
export type LessonSegment = z.infer<typeof LessonSegmentSchema>;

export const LessonSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  youtubeId: z.string().min(5),
  targetLang: TargetLanguageCodeSchema,
  category: LessonCategorySchema,
  level: CefrLevelSchema,
  durationSec: z.number().int().positive(),
  title: z.string().min(1),
  channel: z.string().min(1),
  tags: z.array(z.string().min(1)),
  segments: z.array(LessonSegmentSchema).min(1),
  sourceType: LessonSourceTypeSchema.optional(),
  isCustom: z.boolean().optional(),
  mediaFileName: z.string().optional(),
  mediaMimeType: z.string().optional(),
  hasStoredBlob: z.boolean().optional(),
  syncOffsetSec: z.number().optional(),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const LessonSummarySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  youtubeId: z.string().min(5),
  targetLang: TargetLanguageCodeSchema,
  category: LessonCategorySchema,
  level: CefrLevelSchema,
  durationSec: z.number().int().positive(),
  title: z.string().min(1),
  channel: z.string().min(1),
  tags: z.array(z.string().min(1)),
  segmentCount: z.number().int().positive(),
  sourceType: LessonSourceTypeSchema.optional(),
  isCustom: z.boolean().optional(),
  mediaFileName: z.string().optional(),
  mediaMimeType: z.string().optional(),
  hasStoredBlob: z.boolean().optional(),
  syncOffsetSec: z.number().optional(),
});
export type LessonSummary = z.infer<typeof LessonSummarySchema>;
