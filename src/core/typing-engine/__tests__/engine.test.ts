import { describe, expect, it } from "vitest";
import { enProfile } from "@/core/languages";
import {
  applyWordInput,
  calculateMetrics,
  commitActiveWord,
  createInitialMetrics,
  createModeSegmentState,
  createSegmentState,
  prepareSegmentWords,
  revealNextHint,
} from "../index";

describe("prepareSegmentWords", () => {
  it("prepares all words when wordsToType is 'all'", () => {
    const words = prepareSegmentWords("Hello, world!", enProfile, {
      wordsToType: "all",
      skipPunctuation: false,
    });
    expect(words).toHaveLength(2);
    expect(words[0].requiredTarget).toBe("Hello,");
    expect(words[1].requiredTarget).toBe("world!");
    expect(words.every((w) => w.isActive)).toBe(true);
  });

  it("skips punctuation characters when skipPunctuation is enabled", () => {
    const words = prepareSegmentWords("Hello, world! —", enProfile, {
      wordsToType: "all",
      skipPunctuation: true,
    });
    expect(words[0].requiredTarget).toBe("Hello");
    expect(words[1].requiredTarget).toBe("world");
    expect(words[2].requiredTarget).toBe("");
    expect(words[2].isActive).toBe(false);
  });

  it("requires only first alphanumeric letter in 'first-letters' mode", () => {
    const words = prepareSegmentWords("Clear blue skies.", enProfile, {
      wordsToType: "first-letters",
      skipPunctuation: false,
    });
    expect(words.map((w) => w.requiredTarget)).toEqual(["C", "b", "s"]);
    expect(words.every((w) => w.isActive)).toBe(true);
  });

  it("selects deterministic subsets for 'moderate' and 'light' modes", () => {
    const sentence =
      "I love the mountains and the clear blue skies every single morning";
    const moderate = prepareSegmentWords(
      sentence,
      enProfile,
      { wordsToType: "moderate", skipPunctuation: true },
      7
    );
    const light = prepareSegmentWords(
      sentence,
      enProfile,
      { wordsToType: "light", skipPunctuation: true },
      7
    );

    const modCount = moderate.filter((w) => w.isActive).length;
    const lightCount = light.filter((w) => w.isActive).length;

    expect(modCount).toBeGreaterThanOrEqual(1);
    expect(modCount).toBeLessThan(moderate.length);
    expect(lightCount).toBeGreaterThanOrEqual(1);
    expect(lightCount).toBeLessThanOrEqual(modCount);
  });
});

describe("3-color typing engine workflow", () => {
  it("tracks clean hits (correct), mistakes (error), and backspace fixes (corrected)", () => {
    let state = createSegmentState(1, "I don’t go", enProfile, {
      wordsToType: "all",
      skipPunctuation: false,
    });
    let metrics = createInitialMetrics();

    // Word 0: "I"
    let res = applyWordInput(state, metrics, "i", enProfile, 1500, 1000);
    state = res.state;
    metrics = res.metrics;
    expect(res.wordReadyToCommit).toBe(true);
    expect(state.wordStates[0].charStatuses).toEqual(["correct"]);

    // Commit word 0 with Space -> advances to word 1 ("don’t", normalized "don't")
    const commit0 = commitActiveWord(state);
    expect(commit0.advanced).toBe(true);
    state = commit0.state;
    expect(state.activeWordIndex).toBe(1);

    // Type "don'x" (mistake at pos 4)
    res = applyWordInput(state, metrics, "don'x", enProfile, 2500, 1000);
    state = res.state;
    metrics = res.metrics;
    expect(res.hadNewError).toBe(true);
    expect(res.wordReadyToCommit).toBe(false);
    expect(state.wordStates[1].charStatuses).toEqual([
      "correct",
      "correct",
      "correct",
      "correct",
      "error",
    ]);

    // Space must NOT advance while word has an error
    const blockedCommit = commitActiveWord(state);
    expect(blockedCommit.advanced).toBe(false);
    expect(blockedCommit.state.activeWordIndex).toBe(1);

    // Backspace to "don'" then type "t" -> pos 4 becomes "corrected" (orange)
    res = applyWordInput(state, metrics, "don'", enProfile, 2800, 1000);
    state = res.state;
    metrics = res.metrics;
    res = applyWordInput(state, metrics, "don't", enProfile, 3000, 1000);
    state = res.state;
    metrics = res.metrics;

    expect(res.wordReadyToCommit).toBe(true);
    expect(state.wordStates[1].charStatuses).toEqual([
      "correct",
      "correct",
      "correct",
      "correct",
      "corrected",
    ]);
    // Accuracy is strictly < 100% because of the earlier error
    expect(metrics.accuracy).toBeLessThan(100);
    expect(metrics.accuracy).toBeGreaterThan(70);

    // Commit word 1 -> moves to final word 2 ("go")
    const commit1 = commitActiveWord(state);
    expect(commit1.advanced).toBe(true);
    state = commit1.state;
    expect(state.activeWordIndex).toBe(2);

    // Typing final word "go" auto-completes the entire segment!
    res = applyWordInput(state, metrics, "go", enProfile, 4000, 1000);
    expect(res.state.isCompleted).toBe(true);
    expect(res.state.activeWordIndex).toBe(-1);
    expect(res.metrics.wpm).toBeGreaterThan(0);
  });

  it("handles calculateMetrics edge cases cleanly", () => {
    const empty = calculateMetrics(0, 0, 0, 0);
    expect(empty.accuracy).toBe(100);
    expect(empty.wpm).toBe(0);

    const short = calculateMetrics(2, 2, 2, 500);
    expect(short.wpm).toBe(0);

    // 25 correct chars = 5 words in 30_000ms (0.5 min) => 10 WPM
    const steady = calculateMetrics(25, 25, 25, 30000);
    expect(steady.wpm).toBe(10);
    expect(steady.accuracy).toBe(100);
  });

  it("supports Fill and Write modes with progressive letter-by-letter hints", () => {
    const sentence =
      "I love the mountains, I love the clear blue skies every morning.";
    const fillState = createModeSegmentState("fill", 3, sentence, enProfile, {
      wordsToType: "all",
      skipPunctuation: true,
    });
    const activeCount = fillState.words.filter((w) => w.isActive).length;
    expect(activeCount).toBeGreaterThanOrEqual(1);
    expect(activeCount).toBeLessThan(fillState.words.length);

    const writeState = createModeSegmentState(
      "write",
      3,
      "Hello, world!",
      enProfile,
      {
        wordsToType: "light", // write mode overrides to all words
        skipPunctuation: true,
      }
    );
    expect(writeState.words.every((w) => w.isActive)).toBe(true);
    expect(writeState.revealedHints).toEqual([0, 0]);

    const hinted1 = revealNextHint(writeState);
    expect(hinted1.revealedHints).toEqual([1, 0]);

    // Clamps at active word requiredTarget length
    let cur = hinted1;
    for (let i = 0; i < 20; i += 1) {
      cur = revealNextHint(cur);
    }
    expect(cur.revealedHints[0]).toBe(cur.words[0].requiredTarget.length);
  });
});
