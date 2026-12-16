import type { TargetLanguageCode } from "@/core/types/lesson";
import { enProfile } from "./en";
import type { TargetLanguageProfile } from "./types";

const PROFILES: Record<TargetLanguageCode, TargetLanguageProfile> = {
  en: enProfile,
};

export function getTargetLanguageProfile(
  code: TargetLanguageCode
): TargetLanguageProfile {
  return PROFILES[code];
}

export { enProfile };
export type { TargetLanguageProfile };
