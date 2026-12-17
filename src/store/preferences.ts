import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { ErrorSoundPack, KeySoundPack } from "@/core/audio/soundEngine";
import type { WordsToTypeLevel } from "@/core/typing-engine";
import type { DisplayMode } from "@/core/types/lesson";

export const ACCENT_COLORS = [
  "indigo",
  "ocean",
  "teal",
  "mint",
  "green",
  "purple",
  "pink",
  "coral",
  "orange",
] as const;

export const AI_PROVIDERS = [
  "none",
  "gemini",
  "openrouter",
  "groq",
  "ollama",
] as const;

export type AiProviderType = (typeof AI_PROVIDERS)[number];
export type AccentColor = (typeof ACCENT_COLORS)[number];
export type ThemeMode = "light" | "dark" | "system";
export type AutoReplayInterval = 0 | 2 | 5 | 10;
export type SegmentRepeatCount = 0 | 1 | 2 | 3;

export interface PreferencesData {
  theme: ThemeMode;
  accent: AccentColor;
  practiceFont: string;
  showTranslation: boolean;
  showAiExplainButton: boolean;
  autoReplay: AutoReplayInterval;
  displayMode: DisplayMode;
  wordsToType: WordsToTypeLevel;
  skipPunctuation: boolean;
  blurUpcoming: boolean;
  playbackRate: number;
  keySound: KeySoundPack;
  errorSound: ErrorSoundPack;
  customFonts: string[];
  ttsVoiceURI: string;
  aiProvider: AiProviderType;
  aiApiKey: string;
  aiModel: string;
  aiBaseUrl: string;
  segmentRepeatCount: SegmentRepeatCount;
  dailyGoalSegments: number;
}

export interface PreferencesState extends PreferencesData {
  setTheme: (theme: ThemeMode) => void;
  setAccent: (accent: AccentColor) => void;
  setPracticeFont: (font: string) => void;
  setShowTranslation: (show: boolean) => void;
  setShowAiExplainButton: (show: boolean) => void;
  setAutoReplay: (interval: AutoReplayInterval) => void;
  setDisplayMode: (mode: DisplayMode) => void;
  setWordsToType: (level: WordsToTypeLevel) => void;
  setSkipPunctuation: (skip: boolean) => void;
  setBlurUpcoming: (blur: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setKeySound: (pack: KeySoundPack) => void;
  setErrorSound: (pack: ErrorSoundPack) => void;
  addCustomFont: (fontName: string) => void;
  setTtsVoiceURI: (uri: string) => void;
  setAiProvider: (provider: AiProviderType) => void;
  setAiApiKey: (key: string) => void;
  setAiModel: (model: string) => void;
  setAiBaseUrl: (url: string) => void;
  setSegmentRepeatCount: (count: SegmentRepeatCount) => void;
  setDailyGoalSegments: (count: number) => void;
  hydratePreferences: (prefs: Partial<PreferencesData>) => void;
  resetPreferences: () => void;
}

export const DEFAULT_PREFERENCES: PreferencesData = {
  theme: "system",
  accent: "indigo",
  practiceFont: "Inter",
  showTranslation: true,
  showAiExplainButton: true,
  autoReplay: 0,
  displayMode: "wide",
  wordsToType: "all",
  skipPunctuation: false,
  blurUpcoming: true,
  playbackRate: 1,
  keySound: "soft",
  errorSound: "soft-buzz",
  customFonts: [],
  ttsVoiceURI: "",
  aiProvider: "none",
  aiApiKey: "",
  aiModel: "",
  aiBaseUrl: "http://localhost:11434/v1",
  segmentRepeatCount: 1,
  dailyGoalSegments: 10,
};

function syncDomSnapshot(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setTheme: (theme) => {
        syncDomSnapshot("kinotype:theme", theme);
        set({ theme });
      },
      setAccent: (accent) => {
        syncDomSnapshot("kinotype:accent", accent);
        set({ accent });
      },
      setPracticeFont: (practiceFont) => set({ practiceFont }),
      setShowTranslation: (showTranslation) => set({ showTranslation }),
      setShowAiExplainButton: (showAiExplainButton) =>
        set({ showAiExplainButton }),
      setAutoReplay: (autoReplay) => set({ autoReplay }),
      setDisplayMode: (displayMode) => set({ displayMode }),
      setWordsToType: (wordsToType) => set({ wordsToType }),
      setSkipPunctuation: (skipPunctuation) => set({ skipPunctuation }),
      setBlurUpcoming: (blurUpcoming) => set({ blurUpcoming }),
      setPlaybackRate: (playbackRate) => set({ playbackRate }),
      setKeySound: (keySound) => set({ keySound }),
      setErrorSound: (errorSound) => set({ errorSound }),
      addCustomFont: (fontName) =>
        set((state) => {
          const exists = state.customFonts.some(
            (f) => f.toLowerCase() === fontName.toLowerCase()
          );
          return {
            practiceFont: fontName,
            customFonts: exists
              ? state.customFonts
              : [...state.customFonts, fontName],
          };
        }),
      setTtsVoiceURI: (ttsVoiceURI) => set({ ttsVoiceURI }),
      setAiProvider: (aiProvider) => set({ aiProvider }),
      setAiApiKey: (aiApiKey) => set({ aiApiKey }),
      setAiModel: (aiModel) => set({ aiModel }),
      setAiBaseUrl: (aiBaseUrl) => set({ aiBaseUrl }),
      setSegmentRepeatCount: (segmentRepeatCount) => set({ segmentRepeatCount }),
      setDailyGoalSegments: (dailyGoalSegments) =>
        set({
          dailyGoalSegments: Math.max(1, Math.min(500, Math.round(dailyGoalSegments))),
        }),
      hydratePreferences: (prefs) => {
        if (prefs.theme) syncDomSnapshot("kinotype:theme", prefs.theme);
        if (prefs.accent) syncDomSnapshot("kinotype:accent", prefs.accent);
        set((state) => ({ ...state, ...prefs }));
      },
      resetPreferences: () => {
        syncDomSnapshot("kinotype:theme", DEFAULT_PREFERENCES.theme);
        syncDomSnapshot("kinotype:accent", DEFAULT_PREFERENCES.accent);
        set(DEFAULT_PREFERENCES);
      },
    }),
    {
      name: "kinotype:preferences",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage
      ),
      partialize: (state) => ({
        theme: state.theme,
        accent: state.accent,
        practiceFont: state.practiceFont,
        showTranslation: state.showTranslation,
        showAiExplainButton: state.showAiExplainButton,
        autoReplay: state.autoReplay,
        displayMode: state.displayMode,
        wordsToType: state.wordsToType,
        skipPunctuation: state.skipPunctuation,
        blurUpcoming: state.blurUpcoming,
        playbackRate: state.playbackRate,
        keySound: state.keySound,
        errorSound: state.errorSound,
        customFonts: state.customFonts,
        ttsVoiceURI: state.ttsVoiceURI,
        aiProvider: state.aiProvider,
        aiApiKey: state.aiApiKey,
        aiModel: state.aiModel,
        aiBaseUrl: state.aiBaseUrl,
        segmentRepeatCount: state.segmentRepeatCount,
        dailyGoalSegments: state.dailyGoalSegments,
      }),
      merge: (persistedState, currentState) => {
        const raw = (persistedState as (Omit<Partial<PreferencesData>, "displayMode"> & {
          displayMode?: string;
        })) ?? {};
        const migratedMode: DisplayMode =
          raw.displayMode === "default" || !raw.displayMode
            ? "wide"
            : (raw.displayMode as DisplayMode);
        return {
          ...currentState,
          ...raw,
          displayMode: migratedMode,
        };
      },
    }
  )
);

export function getPreferencesSnapshot(): PreferencesData {
  const s = usePreferencesStore.getState();
  return {
    theme: s.theme,
    accent: s.accent,
    practiceFont: s.practiceFont,
    showTranslation: s.showTranslation,
    showAiExplainButton: s.showAiExplainButton,
    autoReplay: s.autoReplay,
    displayMode: s.displayMode,
    wordsToType: s.wordsToType,
    skipPunctuation: s.skipPunctuation,
    blurUpcoming: s.blurUpcoming,
    playbackRate: s.playbackRate,
    keySound: s.keySound,
    errorSound: s.errorSound,
    customFonts: s.customFonts,
    ttsVoiceURI: s.ttsVoiceURI,
    aiProvider: s.aiProvider,
    aiApiKey: s.aiApiKey,
    aiModel: s.aiModel,
    aiBaseUrl: s.aiBaseUrl,
    segmentRepeatCount: s.segmentRepeatCount,
    dailyGoalSegments: s.dailyGoalSegments,
  };
}
