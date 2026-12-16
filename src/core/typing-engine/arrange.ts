import type { TargetLanguageProfile } from "@/core/languages";
import type { ArrangeActionResult, ArrangeState, ArrangeTile } from "./types";

export const ARRANGE_HOTKEYS = [
  "a",
  "s",
  "d",
  "f",
  "j",
  "k",
  "l",
  "g",
  "h",
  "q",
  "w",
  "e",
  "r",
  "u",
  "i",
  "o",
  "p",
] as const;

function nextPrng(state: number): number {
  let x = state >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

/**
 * Splits a sentence into 1–2 word tiles sized for home-row keyboard shortcuts.
 */
export function buildArrangeChunks(
  text: string,
  profile: TargetLanguageProfile
): string[] {
  const words = profile.tokenizeWords(text);
  if (words.length <= 6) {
    return words;
  }

  const chunks: string[] = [];
  let i = 0;

  if (words.length <= 12) {
    while (i < words.length) {
      const remaining = words.length - i;
      if (remaining >= 2 && (chunks.length % 2 === 1 || remaining > 6)) {
        chunks.push(`${words[i]} ${words[i + 1]}`);
        i += 2;
      } else {
        chunks.push(words[i]);
        i += 1;
      }
    }
    return chunks;
  }

  while (i < words.length) {
    if (i + 1 < words.length) {
      chunks.push(`${words[i]} ${words[i + 1]}`);
      i += 2;
    } else {
      chunks.push(words[i]);
      i += 1;
    }
  }

  while (chunks.length > ARRANGE_HOTKEYS.length) {
    const last = chunks.pop();
    if (last) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${last}`;
    }
  }

  return chunks;
}

/**
 * Builds a deterministically shuffled Arrange state with single-letter hotkeys.
 */
export function createArrangeState(
  segmentId: number,
  text: string,
  profile: TargetLanguageProfile
): ArrangeState {
  const expectedTexts = buildArrangeChunks(text, profile);
  const rawTiles = expectedTexts.map((chunk, correctIndex) => ({
    id: `tile-${segmentId}-${correctIndex}`,
    text: chunk,
    correctIndex,
  }));

  const shuffled = [...rawTiles];
  let seed = (segmentId * 2654435761 + expectedTexts.length * 40503) >>> 0;
  if (seed === 0) seed = 1337;

  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    seed = nextPrng(seed);
    const j = seed % (i + 1);
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  if (
    shuffled.length >= 2 &&
    shuffled.every((t, idx) => t.correctIndex === idx)
  ) {
    const first = shuffled.shift();
    if (first) shuffled.push(first);
  }

  const tiles: ArrangeTile[] = shuffled.map((tile, idx) => ({
    ...tile,
    hotkey: ARRANGE_HOTKEYS[idx] ?? String(idx + 1),
  }));

  return {
    segmentId,
    expectedTexts,
    tiles,
    placedTileIds: [],
    wrongTileId: null,
    mistakes: 0,
    hintsUsed: 0,
    isCompleted: expectedTexts.length === 0,
  };
}

/**
 * Attempts to place a tile into the next expected sentence slot.
 * Matches by normalized text so duplicate chunks (e.g. "I love") are interchangeable.
 */
export function placeArrangeTile(
  state: ArrangeState,
  tileId: string
): ArrangeActionResult {
  if (state.isCompleted || state.placedTileIds.includes(tileId)) {
    return { state, wasCorrect: false, changed: false };
  }

  const tile = state.tiles.find((t) => t.id === tileId);
  if (!tile) {
    return { state, wasCorrect: false, changed: false };
  }

  const nextSlotIdx = state.placedTileIds.length;
  const expectedText = state.expectedTexts[nextSlotIdx];
  if (expectedText === undefined) {
    return { state, wasCorrect: false, changed: false };
  }

  const isMatch =
    tile.text.trim().toLowerCase() === expectedText.trim().toLowerCase();

  if (isMatch) {
    const nextPlaced = [...state.placedTileIds, tileId];
    return {
      state: {
        ...state,
        placedTileIds: nextPlaced,
        wrongTileId: null,
        isCompleted: nextPlaced.length === state.expectedTexts.length,
      },
      wasCorrect: true,
      changed: true,
    };
  }

  return {
    state: {
      ...state,
      wrongTileId: tileId,
      mistakes: state.mistakes + 1,
    },
    wasCorrect: false,
    changed: true,
  };
}

/**
 * Auto-places the next correct tile as a hint.
 */
export function applyArrangeHint(state: ArrangeState): ArrangeActionResult {
  if (state.isCompleted) {
    return { state, wasCorrect: false, changed: false };
  }

  const nextSlotIdx = state.placedTileIds.length;
  const expectedText = state.expectedTexts[nextSlotIdx];
  if (expectedText === undefined) {
    return { state, wasCorrect: false, changed: false };
  }

  const placedSet = new Set(state.placedTileIds);
  const match = state.tiles.find(
    (t) =>
      !placedSet.has(t.id) &&
      t.text.trim().toLowerCase() === expectedText.trim().toLowerCase()
  );

  if (!match) {
    return { state, wasCorrect: false, changed: false };
  }

  const nextPlaced = [...state.placedTileIds, match.id];
  return {
    state: {
      ...state,
      placedTileIds: nextPlaced,
      wrongTileId: null,
      hintsUsed: state.hintsUsed + 1,
      isCompleted: nextPlaced.length === state.expectedTexts.length,
    },
    wasCorrect: true,
    changed: true,
  };
}
