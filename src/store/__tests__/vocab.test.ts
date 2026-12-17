import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { createKinoTypeDB, type KinoTypeDB } from "../db";
import {
  clearSegmentMistake,
  getLessonMistakeIndices,
  recordSegmentMistake,
  removeVocabWord,
  reviewVocabWord,
  saveVocabWord,
} from "../vocab";

const createdDbs: KinoTypeDB[] = [];

function makeTestDb(suffix: string): KinoTypeDB {
  const instance = createKinoTypeDB(`kinotype-vocab-test-${suffix}-${Date.now()}`);
  createdDbs.push(instance);
  return instance;
}

afterEach(async () => {
  for (const instance of createdDbs.splice(0)) {
    await instance.delete();
  }
});

const T0 = 1_700_000_000_000;

describe("vocab & mistake store", () => {
  it("normalizes words, rejects empty input, and preserves SRS state on update", async () => {
    const db = makeTestDb("save");

    expect(await saveVocabWord({ word: "  ...!!  " }, db, T0)).toBeNull();

    const first = await saveVocabWord(
      {
        word: "  Hello! ",
        phonetic: "/həˈloʊ/",
        partOfSpeech: "noun",
        definition: "A greeting.",
        contextSentence: "Hello, world!",
        lessonId: "lesson-1",
        lessonTitle: "Intro",
        segmentIndex: 2,
      },
      db,
      T0
    );
    expect(first?.id).toBe("hello");
    expect(first?.word).toBe("hello");
    expect(first?.addedAt).toBe(T0);

    const reviewed = await reviewVocabWord("hello", "good", db, T0);
    expect(reviewed?.reps).toBe(1);
    expect(reviewed?.intervalDays).toBe(1);

    // Updating personal note must keep the existing SRS progress & addedAt.
    const updated = await saveVocabWord(
      { word: "HELLO", noteFa: "سلام" },
      db,
      T0 + 5000
    );
    expect(updated?.noteFa).toBe("سلام");
    expect(updated?.reps).toBe(1);
    expect(updated?.intervalDays).toBe(1);
    expect(updated?.addedAt).toBe(T0);
    expect(updated?.dueAt).toBe(reviewed?.dueAt);
  });

  it("removes words using unnormalized input", async () => {
    const db = makeTestDb("remove");
    await saveVocabWord({ word: "Resilient" }, db, T0);
    expect(await db.vocab.count()).toBe(1);

    await removeVocabWord("  resilient! ", db);
    expect(await db.vocab.count()).toBe(0);
  });

  it("persists SM-2 reviews across all grades and handles missing words", async () => {
    const db = makeTestDb("review");
    expect(await reviewVocabWord("missing", "good", db, T0)).toBeNull();

    await saveVocabWord({ word: "ephemeral" }, db, T0);
    const s1 = await reviewVocabWord("ephemeral", "good", db, T0);
    const s2 = await reviewVocabWord("ephemeral", "easy", db, T0);
    expect(s1?.intervalDays).toBe(1);
    expect(s2?.reps).toBe(2);
    expect(s2?.intervalDays).toBeGreaterThan(1);

    const s3 = await reviewVocabWord("ephemeral", "hard", db, T0);
    expect(s3?.reps).toBe(3);

    const s4 = await reviewVocabWord("ephemeral", "again", db, T0);
    expect(s4?.reps).toBe(0);
    expect(s4?.lapses).toBe(1);

    const persisted = await db.vocab.get("ephemeral");
    expect(persisted?.lapses).toBe(1);
  });

  it("tracks, scopes, sorts, and clears lesson mistakes", async () => {
    const db = makeTestDb("mistakes");

    await recordSegmentMistake(
      {
        lessonId: "lesson-a",
        segmentIndex: 5,
        sentence: "Line five.",
        wrongCount: 2,
        hintCount: 1,
      },
      db,
      T0
    );
    await recordSegmentMistake(
      {
        lessonId: "lesson-a",
        segmentIndex: 5,
        sentence: "Line five.",
        wrongCount: 1,
        hintCount: 2,
      },
      db,
      T0 + 1000
    );
    await recordSegmentMistake(
      {
        lessonId: "lesson-a",
        segmentIndex: 1,
        sentence: "Line one.",
        wrongCount: 1,
        hintCount: 0,
      },
      db,
      T0 + 2000
    );
    await recordSegmentMistake(
      {
        lessonId: "lesson-b",
        segmentIndex: 3,
        sentence: "Other lesson.",
        wrongCount: 4,
        hintCount: 0,
      },
      db,
      T0 + 3000
    );

    const rec = await db.mistakes.get("lesson-a:5");
    expect(rec?.wrongCount).toBe(3);
    expect(rec?.hintCount).toBe(3);

    expect(await getLessonMistakeIndices("lesson-a", db)).toEqual([1, 5]);
    expect(await getLessonMistakeIndices("lesson-b", db)).toEqual([3]);

    await clearSegmentMistake("lesson-a", 1, db);
    expect(await getLessonMistakeIndices("lesson-a", db)).toEqual([5]);
  });
});
