import type { TargetLanguageCode } from "@/core/types/lesson";

export interface TargetLanguageProfile {
  code: TargetLanguageCode;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  defaultPracticeFont: string;
  practiceFonts: readonly string[];
  supportsFirstLetterMode: boolean;
  normalizeChar: (char: string) => string;
  tokenizeWords: (text: string) => string[];
}
