import type { TargetLanguageProfile } from "@/core/languages";
import type {
  ApplyWordInputResult,
  CharStatus,
  CommitWordResult,
  PreparedChar,
  PreparedWord,
  SegmentTypingState,
  TypingMetrics,
  TypingOptions,
  WordTypingState,
} from "./types";

const ALPHA_NUM_RE = /[\p{L}\p{N}]/u;

function deterministicRatio(seed: number, wordIndex: number): number {
  let x = (seed * 2654435761 + (wordIndex + 1) * 1597334677) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 0xffffffff;
}

function selectActiveWordIndices(
  candidateIndices: number[],
  level: TypingOptions["wordsToType"] | "fill",
  segmentSeed: number
): Set<number> {
  if (candidateIndices.length === 0) return new Set();
  if (level === "all" || level === "first-letters") {
    return new Set(candidateIndices);
  }

  const threshold =
    level === "moderate" ? 0.55 : level === "fill" ? 0.45 : 0.35;
  const selected = new Set<number>();

  for (const idx of candidateIndices) {
    if (deterministicRatio(segmentSeed, idx) < threshold) {
      selected.add(idx);
    }
  }

  // Guarantee at least one active word per segment when candidates exist.
  if (selected.size === 0) {
    selected.add(candidateIndices[0]);
  }

  return selected;
}

/**
 * Prepares tokenized words and target characters for a subtitle segment.
 */
export function prepareSegmentWords(
  text: string,
  profile: TargetLanguageProfile,
  options: TypingOptions,
  segmentSeed = 1,
  selectionOverride?: "fill"
): PreparedWord[] {
  const tokens = profile.tokenizeWords(text);
  const firstLetterMode =
    options.wordsToType === "first-letters" && profile.supportsFirstLetterMode;

  const baseWords = tokens.map((raw, index) => {
    const chars: PreparedChar[] = [];
    let firstAlphaSeen = false;

    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      const normalized = profile.normalizeChar(ch);
      const isAlphaNum = ALPHA_NUM_RE.test(normalized);

      let isSkipped = false;
      if (firstLetterMode) {
        if (!isAlphaNum || firstAlphaSeen) {
          isSkipped = true;
        } else {
          firstAlphaSeen = true;
        }
      } else if (options.skipPunctuation && !isAlphaNum) {
        isSkipped = true;
      }

      chars.push({
        raw: ch,
        target: isSkipped ? null : normalized,
        isSkipped,
        indexInWord: i,
      });
    }

    const requiredTarget = chars
      .filter((c) => !c.isSkipped && c.target !== null)
      .map((c) => c.target as string)
      .join("");

    return {
      index,
      raw,
      chars,
      requiredTarget,
    };
  });

  const candidateIndices = baseWords
    .filter((w) => w.requiredTarget.length > 0)
    .map((w) => w.index);

  const activeSet = selectActiveWordIndices(
    candidateIndices,
    selectionOverride ?? options.wordsToType,
    segmentSeed
  );

  return baseWords.map((w) => ({
    ...w,
    isActive: activeSet.has(w.index),
  }));
}

export function createInitialMetrics(): TypingMetrics {
  return {
    correctChars: 0,
    totalKeystrokes: 0,
    firstTryCorrectKeystrokes: 0,
    wpm: 0,
    accuracy: 100,
    elapsedMs: 0,
  };
}

export function calculateMetrics(
  correctChars: number,
  firstTryCorrectKeystrokes: number,
  totalKeystrokes: number,
  elapsedMs: number
): TypingMetrics {
  const accuracy =
    totalKeystrokes === 0
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round((firstTryCorrectKeystrokes / totalKeystrokes) * 100)
          )
        );

  const effectiveMs = Math.max(elapsedMs, 1000);
  const wpm =
    correctChars < 3 || elapsedMs <= 0
      ? 0
      : Math.round(correctChars / 5 / (effectiveMs / 60000));

  return {
    correctChars,
    totalKeystrokes,
    firstTryCorrectKeystrokes,
    wpm,
    accuracy,
    elapsedMs,
  };
}

function makeInitialWordState(word: PreparedWord): WordTypingState {
  return {
    input: "",
    charStatuses: new Array<CharStatus>(word.requiredTarget.length).fill(
      "pending"
    ),
    hadErrorAtPos: new Array<boolean>(word.requiredTarget.length).fill(false),
    completed: !word.isActive,
  };
}

function findNextActiveWordIndex(
  words: PreparedWord[],
  wordStates: WordTypingState[],
  fromIndex: number
): number {
  for (let i = fromIndex; i < words.length; i += 1) {
    if (words[i].isActive && !wordStates[i].completed) {
      return i;
    }
  }
  return -1;
}

/**
 * Initializes the typing state for a segment.
 */
export function createSegmentState(
  segmentId: number,
  text: string,
  profile: TargetLanguageProfile,
  options: TypingOptions
): SegmentTypingState {
  const words = prepareSegmentWords(text, profile, options, segmentId);
  const wordStates = words.map(makeInitialWordState);
  const firstActive = findNextActiveWordIndex(words, wordStates, 0);

  return {
    segmentId,
    words,
    wordStates,
    revealedHints: new Array<number>(words.length).fill(0),
    activeWordIndex: firstActive,
    isCompleted: firstActive === -1,
  };
}

/**
 * Initializes segment typing state tailored for Type, Fill, or Write mode.
 */
export function createModeSegmentState(
  mode: "type" | "fill" | "write",
  segmentId: number,
  text: string,
  profile: TargetLanguageProfile,
  options: TypingOptions
): SegmentTypingState {
  if (mode === "type") {
    return createSegmentState(segmentId, text, profile, options);
  }

  const modeOptions: TypingOptions = { ...options, wordsToType: "all" };
  const words = prepareSegmentWords(
    text,
    profile,
    modeOptions,
    segmentId,
    mode === "fill" ? "fill" : undefined
  );
  const wordStates = words.map(makeInitialWordState);
  const firstActive = findNextActiveWordIndex(words, wordStates, 0);

  return {
    segmentId,
    words,
    wordStates,
    revealedHints: new Array<number>(words.length).fill(0),
    activeWordIndex: firstActive,
    isCompleted: firstActive === -1,
  };
}

/**
 * Reveals one additional pending letter for the currently active word (used in Fill & Write).
 */
export function revealNextHint(state: SegmentTypingState): SegmentTypingState {
  if (state.isCompleted || state.activeWordIndex < 0) {
    return state;
  }

  const idx = state.activeWordIndex;
  const word = state.words[idx];
  const currentRevealed = state.revealedHints[idx] ?? 0;

  if (currentRevealed >= word.requiredTarget.length) {
    return state;
  }

  const nextHints = [...state.revealedHints];
  nextHints[idx] = currentRevealed + 1;

  return {
    ...state,
    revealedHints: nextHints,
  };
}

function charsMatch(
  typed: string,
  expected: string,
  caseSensitive: boolean
): boolean {
  if (caseSensitive) return typed === expected;
  return typed.toLowerCase() === expected.toLowerCase();
}

export function isWordMatched(
  word: PreparedWord,
  wordState: WordTypingState
): boolean {
  if (!word.isActive) return true;
  if (wordState.input.length !== word.requiredTarget.length) return false;
  return wordState.charStatuses.every(
    (status) => status === "correct" || status === "corrected"
  );
}

/**
 * Evaluates user input for a single active word and computes keystroke deltas.
 */
export function evaluateWordInput(
  word: PreparedWord,
  prevState: WordTypingState,
  rawInput: string,
  profile: TargetLanguageProfile,
  caseSensitive = false
): {
  nextWordState: WordTypingState;
  addedCorrectFirstTry: number;
  addedTotalKeystrokes: number;
  hadNewError: boolean;
} {
  const normalizedChars: string[] = [];
  for (const ch of rawInput) {
    normalizedChars.push(profile.normalizeChar(ch));
  }
  const maxLen = word.requiredTarget.length + 2;
  const normalizedInput = normalizedChars.slice(0, maxLen).join("");

  const hadErrorAtPos = [...prevState.hadErrorAtPos];
  const charStatuses = new Array<CharStatus>(word.requiredTarget.length).fill(
    "pending"
  );

  let addedTotalKeystrokes = 0;
  let addedCorrectFirstTry = 0;
  let hadNewError = false;

  if (normalizedInput.length > prevState.input.length) {
    for (
      let pos = prevState.input.length;
      pos < normalizedInput.length;
      pos += 1
    ) {
      addedTotalKeystrokes += 1;
      if (pos < word.requiredTarget.length) {
        if (
          charsMatch(
            normalizedInput[pos],
            word.requiredTarget[pos],
            caseSensitive
          )
        ) {
          if (!hadErrorAtPos[pos]) {
            addedCorrectFirstTry += 1;
          }
        } else {
          hadErrorAtPos[pos] = true;
          hadNewError = true;
        }
      } else {
        hadNewError = true;
      }
    }
  }

  const overlap = Math.min(normalizedInput.length, word.requiredTarget.length);
  for (let i = 0; i < overlap; i += 1) {
    if (charsMatch(normalizedInput[i], word.requiredTarget[i], caseSensitive)) {
      charStatuses[i] = hadErrorAtPos[i] ? "corrected" : "correct";
    } else {
      charStatuses[i] = "error";
      hadErrorAtPos[i] = true;
    }
  }

  return {
    nextWordState: {
      input: normalizedInput,
      charStatuses,
      hadErrorAtPos,
      completed: false,
    },
    addedCorrectFirstTry,
    addedTotalKeystrokes,
    hadNewError,
  };
}

/**
 * Applies input to the currently active word in a segment and updates live WPM/Accuracy.
 * Automatically completes the segment when the final active word is typed accurately.
 */
export function applyWordInput(
  state: SegmentTypingState,
  metrics: TypingMetrics,
  rawInput: string,
  profile: TargetLanguageProfile,
  nowMs: number,
  startedAtMs: number | null,
  caseSensitive = false
): ApplyWordInputResult {
  if (state.isCompleted || state.activeWordIndex < 0) {
    return {
      state,
      metrics,
      hadNewError: false,
      wordReadyToCommit: false,
    };
  }

  const idx = state.activeWordIndex;
  const word = state.words[idx];
  const prevWordState = state.wordStates[idx];

  const evaluation = evaluateWordInput(
    word,
    prevWordState,
    rawInput,
    profile,
    caseSensitive
  );

  const prevMatched = prevWordState.charStatuses.filter(
    (s) => s === "correct" || s === "corrected"
  ).length;
  const nextMatched = evaluation.nextWordState.charStatuses.filter(
    (s) => s === "correct" || s === "corrected"
  ).length;

  const nextCorrectChars = Math.max(
    0,
    metrics.correctChars + (nextMatched - prevMatched)
  );
  const nextTotalKeystrokes =
    metrics.totalKeystrokes + evaluation.addedTotalKeystrokes;
  const nextFirstTryCorrect =
    metrics.firstTryCorrectKeystrokes + evaluation.addedCorrectFirstTry;
  const elapsedMs =
    startedAtMs === null ? metrics.elapsedMs : Math.max(0, nowMs - startedAtMs);

  const nextMetrics = calculateMetrics(
    nextCorrectChars,
    nextFirstTryCorrect,
    nextTotalKeystrokes,
    elapsedMs
  );

  const nextWordStates = [...state.wordStates];
  const matched = isWordMatched(word, evaluation.nextWordState);

  // Check if there are any active words remaining after this word
  const hasMoreActiveWords = state.words.some(
    (w, i) => i > idx && w.isActive && !state.wordStates[i].completed
  );

  if (matched && !hasMoreActiveWords) {
    nextWordStates[idx] = {
      ...evaluation.nextWordState,
      completed: true,
    };
    return {
      state: {
        ...state,
        wordStates: nextWordStates,
        activeWordIndex: -1,
        isCompleted: true,
      },
      metrics: nextMetrics,
      hadNewError: evaluation.hadNewError,
      wordReadyToCommit: true,
    };
  }

  nextWordStates[idx] = evaluation.nextWordState;

  return {
    state: {
      ...state,
      wordStates: nextWordStates,
    },
    metrics: nextMetrics,
    hadNewError: evaluation.hadNewError,
    wordReadyToCommit: matched,
  };
}

/**
 * Commits the active word (typically on Space) and advances to the next active word.
 */
export function commitActiveWord(state: SegmentTypingState): CommitWordResult {
  if (state.isCompleted || state.activeWordIndex < 0) {
    return { state, advanced: false };
  }

  const idx = state.activeWordIndex;
  const word = state.words[idx];
  const currentWordState = state.wordStates[idx];

  if (!isWordMatched(word, currentWordState)) {
    return { state, advanced: false };
  }

  const nextWordStates = [...state.wordStates];
  nextWordStates[idx] = {
    ...currentWordState,
    completed: true,
  };

  const nextActive = findNextActiveWordIndex(
    state.words,
    nextWordStates,
    idx + 1
  );

  return {
    state: {
      ...state,
      wordStates: nextWordStates,
      activeWordIndex: nextActive,
      isCompleted: nextActive === -1,
    },
    advanced: true,
  };
}
