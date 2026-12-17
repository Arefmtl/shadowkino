import { createInitialSrsState, scheduleNextReview, type ReviewGrade } from "@/core/srs/sm2";
import { normalizeLookupWord } from "@/core/dictionary/lookup";
import { getDb, type KinoTypeDB, type MistakeRecord, type VocabRecord } from "./db";

export interface SaveVocabInput {
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition?: string;
  noteFa?: string;
  contextSentence?: string;
  lessonId?: string;
  lessonTitle?: string;
  segmentIndex?: number;
}

export function mistakeKey(lessonId: string, segmentIndex: number): string {
  return `${lessonId}:${segmentIndex}`;
}

export async function saveVocabWord(
  input: SaveVocabInput,
  database: KinoTypeDB | null = getDb(),
  nowMs: number = Date.now()
): Promise<VocabRecord | null> {
  if (!database) return null;
  const id = normalizeLookupWord(input.word);
  if (!id) return null;

  const existing = await database.vocab.get(id);
  const srs = createInitialSrsState(nowMs);
  const record: VocabRecord = {
    id,
    word: id,
    phonetic: input.phonetic ?? existing?.phonetic ?? "",
    partOfSpeech: input.partOfSpeech ?? existing?.partOfSpeech ?? "",
    definition: input.definition ?? existing?.definition ?? "",
    noteFa: input.noteFa ?? existing?.noteFa ?? "",
    contextSentence: input.contextSentence ?? existing?.contextSentence ?? "",
    lessonId: input.lessonId ?? existing?.lessonId ?? "",
    lessonTitle: input.lessonTitle ?? existing?.lessonTitle ?? "",
    segmentIndex: input.segmentIndex ?? existing?.segmentIndex ?? 0,
    addedAt: existing?.addedAt ?? nowMs,
    reps: existing?.reps ?? srs.reps,
    intervalDays: existing?.intervalDays ?? srs.intervalDays,
    easeFactor: existing?.easeFactor ?? srs.easeFactor,
    lapses: existing?.lapses ?? srs.lapses,
    dueAt: existing?.dueAt ?? srs.dueAt,
  };
  await database.vocab.put(record);
  return record;
}

export async function removeVocabWord(
  word: string,
  database: KinoTypeDB | null = getDb()
): Promise<void> {
  if (!database) return;
  await database.vocab.delete(normalizeLookupWord(word));
}

export async function reviewVocabWord(
  id: string,
  grade: ReviewGrade,
  database: KinoTypeDB | null = getDb(),
  nowMs: number = Date.now()
): Promise<VocabRecord | null> {
  if (!database) return null;
  const existing = await database.vocab.get(id);
  if (!existing) return null;
  const next = scheduleNextReview(existing, grade, nowMs);
  const updated: VocabRecord = { ...existing, ...next };
  await database.vocab.put(updated);
  return updated;
}

export async function recordSegmentMistake(
  input: {
    lessonId: string;
    segmentIndex: number;
    sentence: string;
    wrongCount: number;
    hintCount: number;
  },
  database: KinoTypeDB | null = getDb(),
  nowMs: number = Date.now()
): Promise<void> {
  if (!database) return;
  const key = mistakeKey(input.lessonId, input.segmentIndex);
  const existing = await database.mistakes.get(key);
  const record: MistakeRecord = {
    key,
    lessonId: input.lessonId,
    segmentIndex: input.segmentIndex,
    sentence: input.sentence,
    wrongCount: (existing?.wrongCount ?? 0) + input.wrongCount,
    hintCount: (existing?.hintCount ?? 0) + input.hintCount,
    updatedAt: nowMs,
  };
  await database.mistakes.put(record);
}

export async function clearSegmentMistake(
  lessonId: string,
  segmentIndex: number,
  database: KinoTypeDB | null = getDb()
): Promise<void> {
  if (!database) return;
  await database.mistakes.delete(mistakeKey(lessonId, segmentIndex));
}

export async function getLessonMistakeIndices(
  lessonId: string,
  database: KinoTypeDB | null = getDb()
): Promise<number[]> {
  if (!database) return [];
  const rows = await database.mistakes.where("lessonId").equals(lessonId).toArray();
  return rows.map((r) => r.segmentIndex).sort((a, b) => a - b);
}
