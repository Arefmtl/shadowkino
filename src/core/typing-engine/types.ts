export type WordsToTypeLevel = "all" | "moderate" | "light" | "first-letters";

export type CharStatus = "pending" | "correct" | "error" | "corrected";

export interface TypingOptions {
  wordsToType: WordsToTypeLevel;
  skipPunctuation: boolean;
  caseSensitive?: boolean;
}

export interface PreparedChar {
  raw: string;
  target: string | null;
  isSkipped: boolean;
  indexInWord: number;
}

export interface PreparedWord {
  index: number;
  raw: string;
  isActive: boolean;
  chars: PreparedChar[];
  requiredTarget: string;
}

export interface WordTypingState {
  input: string;
  charStatuses: CharStatus[];
  hadErrorAtPos: boolean[];
  completed: boolean;
}

export interface TypingMetrics {
  correctChars: number;
  totalKeystrokes: number;
  firstTryCorrectKeystrokes: number;
  wpm: number;
  accuracy: number;
  elapsedMs: number;
}

export interface SegmentTypingState {
  segmentId: number;
  words: PreparedWord[];
  wordStates: WordTypingState[];
  revealedHints: number[];
  activeWordIndex: number;
  isCompleted: boolean;
}

export interface ApplyWordInputResult {
  state: SegmentTypingState;
  metrics: TypingMetrics;
  hadNewError: boolean;
  wordReadyToCommit: boolean;
}

export interface CommitWordResult {
  state: SegmentTypingState;
  advanced: boolean;
}

export interface ArrangeTile {
  id: string;
  text: string;
  correctIndex: number;
  hotkey: string;
}

export interface ArrangeState {
  segmentId: number;
  expectedTexts: string[];
  tiles: ArrangeTile[];
  placedTileIds: string[];
  wrongTileId: string | null;
  mistakes: number;
  hintsUsed: number;
  isCompleted: boolean;
}

export interface ArrangeActionResult {
  state: ArrangeState;
  wasCorrect: boolean;
  changed: boolean;
}
