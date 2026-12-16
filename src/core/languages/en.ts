import type { TargetLanguageProfile } from "./types";

const CHAR_REPLACEMENTS: Record<string, string> = {
  "’": "'",
  "‘": "'",
  "‛": "'",
  "`": "'",
  "“": '"',
  "”": '"',
  "„": '"',
  "—": "-",
  "–": "-",
  "−": "-",
  "\u00a0": " ",
};

/**
 * Target language profile for English.
 * Normalizes typographic quotes/dashes to standard ASCII keys and tokenizes words.
 */
export const enProfile: TargetLanguageProfile = {
  code: "en",
  name: "English",
  nativeName: "English",
  dir: "ltr",
  defaultPracticeFont: "Inter",
  practiceFonts: ["Inter", "JetBrains Mono", "Quicksand", "Roboto Slab"],
  supportsFirstLetterMode: true,
  normalizeChar(char: string): string {
    return CHAR_REPLACEMENTS[char] ?? char;
  },
  tokenizeWords(text: string): string[] {
    const trimmed = text.trim();
    if (!trimmed) return [];
    return trimmed.split(/\s+/);
  },
};
