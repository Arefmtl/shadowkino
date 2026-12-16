import { describe, expect, it } from "vitest";
import { enProfile } from "@/core/languages";
import {
  ARRANGE_HOTKEYS,
  applyArrangeHint,
  buildArrangeChunks,
  createArrangeState,
  placeArrangeTile,
} from "../index";

describe("Arrange engine", () => {
  it("builds 1–2 word chunks and assigns unique home-row hotkeys", () => {
    const shortChunks = buildArrangeChunks("Clear blue skies", enProfile);
    expect(shortChunks).toEqual(["Clear", "blue", "skies"]);

    const longSentence =
      "I love the mountains and I love the clear blue skies every morning";
    const longChunks = buildArrangeChunks(longSentence, enProfile);
    expect(longChunks.length).toBeLessThanOrEqual(ARRANGE_HOTKEYS.length);
    expect(longChunks.join(" ")).toBe(longSentence);

    const state = createArrangeState(1, longSentence, enProfile);
    expect(state.tiles).toHaveLength(longChunks.length);
    const hotkeys = new Set(state.tiles.map((t) => t.hotkey));
    expect(hotkeys.size).toBe(state.tiles.length);
    expect(state.isCompleted).toBe(false);
  });

  it("never leaves >=2 tile sentences in pre-solved order", () => {
    for (let segId = 1; segId <= 10; segId += 1) {
      const state = createArrangeState(segId, "Go fast now", enProfile);
      const isIdentity = state.tiles.every(
        (t, idx) => t.correctIndex === idx
      );
      expect(isIdentity).toBe(false);
    }
  });

  it("handles duplicate chunks, mistakes, hints, and full completion", () => {
    // Contains repeated "I love" or repeated word "the"
    const state0 = createArrangeState(2, "the sky and the sea", enProfile);
    expect(state0.expectedTexts).toEqual(["the", "sky", "and", "the", "sea"]);

    // Placing a wrong tile ("sea") increments mistakes and sets wrongTileId
    const seaTile = state0.tiles.find((t) => t.text === "sea")!;
    const wrongRes = placeArrangeTile(state0, seaTile.id);
    expect(wrongRes.wasCorrect).toBe(false);
    expect(wrongRes.changed).toBe(true);
    expect(wrongRes.state.mistakes).toBe(1);
    expect(wrongRes.state.wrongTileId).toBe(seaTile.id);

    // Either "the" tile should be accepted for slot 0!
    const secondTheTile = wrongRes.state.tiles.filter(
      (t) => t.text === "the"
    )[1]!;
    const okRes = placeArrangeTile(wrongRes.state, secondTheTile.id);
    expect(okRes.wasCorrect).toBe(true);
    expect(okRes.state.wrongTileId).toBeNull();
    expect(okRes.state.placedTileIds).toEqual([secondTheTile.id]);

    // Complete remaining slots using hints
    let cur = okRes.state;
    while (!cur.isCompleted) {
      const hintRes = applyArrangeHint(cur);
      expect(hintRes.wasCorrect).toBe(true);
      cur = hintRes.state;
    }

    expect(cur.isCompleted).toBe(true);
    expect(cur.hintsUsed).toBe(4);
    expect(cur.placedTileIds).toHaveLength(5);
  });
});
