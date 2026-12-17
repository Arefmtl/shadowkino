"use client";

import {
  AlertTriangle,
  Bot,
  Compass,
  Check,
  Download,
  Monitor,
  Moon,
  Plus,
  Speech,
  Sun,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_AI_MODELS } from "@/core/ai/explainService";
import {
  ERROR_SOUND_PACKS,
  KEY_SOUND_PACKS,
  playErrorSound,
  playKeySound,
} from "@/core/audio/soundEngine";
import {
  getEnglishVoices,
  isSpeechSupported,
  speakEnglish,
  type VoiceOption,
} from "@/core/audio/speechEngine";
import { RestartTourButton } from "@/components/onboarding/RestartTourButton";
import { enProfile } from "@/core/languages";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import {
  ensureGoogleFontLoaded,
  parseGoogleFontInput,
} from "@/lib/googleFonts";
import { clearAllLocalData, exportBackup, importBackup } from "@/store/backup";
import { getDb } from "@/store/db";
import {
  ACCENT_COLORS,
  AI_PROVIDERS,
  type AccentColor,
  type AiProviderType,
  getPreferencesSnapshot,
  type ThemeMode,
  usePreferencesStore,
} from "@/store/preferences";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const ACCENT_SWATCH_COLORS: Record<AccentColor, string> = {
  indigo: "#4f46e5",
  ocean: "#0284c7",
  teal: "#0d9488",
  mint: "#059669",
  green: "#16a34a",
  purple: "#9333ea",
  pink: "#db2777",
  coral: "#e11d48",
  orange: "#ea580c",
};

export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const tSettings = useTranslations("settings");
  const tThemes = useTranslations("themes");
  const tAccents = useTranslations("accents");
  const tBackup = useTranslations("backup");
  const tSounds = useTranslations("sounds");
  const tTts = useTranslations("tts");
  const tAi = useTranslations("aiExplain");
  const tTour = useTranslations("tour");
  const tGoal = useTranslations("dailyGoal");

  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();

  const theme = usePreferencesStore((s) => s.theme);
  const accent = usePreferencesStore((s) => s.accent);
  const practiceFont = usePreferencesStore((s) => s.practiceFont);
  const customFonts = usePreferencesStore((s) => s.customFonts);
  const showTranslation = usePreferencesStore((s) => s.showTranslation);
  const keySound = usePreferencesStore((s) => s.keySound);
  const errorSound = usePreferencesStore((s) => s.errorSound);
  const ttsVoiceURI = usePreferencesStore((s) => s.ttsVoiceURI);
  const aiProvider = usePreferencesStore((s) => s.aiProvider);
  const aiApiKey = usePreferencesStore((s) => s.aiApiKey);
  const aiModel = usePreferencesStore((s) => s.aiModel);
  const aiBaseUrl = usePreferencesStore((s) => s.aiBaseUrl);
  const dailyGoalSegments = usePreferencesStore((s) => s.dailyGoalSegments);
  const setDailyGoalSegments = usePreferencesStore(
    (s) => s.setDailyGoalSegments
  );
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const setAccent = usePreferencesStore((s) => s.setAccent);
  const setPracticeFont = usePreferencesStore((s) => s.setPracticeFont);
  const addCustomFont = usePreferencesStore((s) => s.addCustomFont);
  const setShowTranslation = usePreferencesStore((s) => s.setShowTranslation);
  const setKeySound = usePreferencesStore((s) => s.setKeySound);
  const setErrorSound = usePreferencesStore((s) => s.setErrorSound);
  const setTtsVoiceURI = usePreferencesStore((s) => s.setTtsVoiceURI);
  const setAiProvider = usePreferencesStore((s) => s.setAiProvider);
  const setAiApiKey = usePreferencesStore((s) => s.setAiApiKey);
  const setAiModel = usePreferencesStore((s) => s.setAiModel);
  const setAiBaseUrl = usePreferencesStore((s) => s.setAiBaseUrl);
  const hydratePreferences = usePreferencesStore((s) => s.hydratePreferences);
  const resetPreferences = usePreferencesStore((s) => s.resetPreferences);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [fontInput, setFontInput] = useState("");
  const [fontMessage, setFontMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !isSpeechSupported()) return;
    const syncVoices = () => setVoices(getEnglishVoices());
    const id = window.setTimeout(syncVoices, 0);
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => {
      window.clearTimeout(id);
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
    };
  }, [open]);

  if (!open) return null;

  const handleLanguageSwitch = (nextLocale: AppLocale) => {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  };

  const handleExport = async () => {
    const db = getDb();
    if (!db) return;
    try {
      const json = await exportBackup(db, getPreferencesSnapshot());
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const dateStr = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `shadowkino-backup-${dateStr}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBackupMessage({ type: "success", text: tBackup("exportSuccess") });
    } catch {
      setBackupMessage({ type: "error", text: tBackup("importError") });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const db = getDb();
    if (!db) return;

    try {
      const raw = await file.text();
      const result = await importBackup(db, raw);
      // Backups never contain the API key; keep the one already set here.
      hydratePreferences({
        ...result.preferences,
        aiApiKey: result.preferences.aiApiKey || aiApiKey,
      });
      setBackupMessage({
        type: "success",
        text: tBackup("importSuccess", {
          favorites: result.counts.favorites,
          progress: result.counts.progress,
        }),
      });
    } catch {
      setBackupMessage({ type: "error", text: tBackup("importError") });
    }
  };

  const handleClearAll = async () => {
    const db = getDb();
    if (db) {
      await clearAllLocalData(db);
    }
    resetPreferences();
    setConfirmClear(false);
    setBackupMessage({ type: "success", text: tSettings("clearSuccess") });
  };

  const handleApplyCustomFont = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseGoogleFontInput(fontInput);
    if (!parsed) {
      setFontMessage({ type: "error", text: tSettings("customFontError") });
      return;
    }
    ensureGoogleFontLoaded(parsed.fontName);
    addCustomFont(parsed.fontName);
    setFontInput("");
    setFontMessage({
      type: "success",
      text: tSettings("customFontAdded", { font: parsed.fontName }),
    });
  };

  const allFonts = Array.from(
    new Set([...enProfile.practiceFonts, ...customFonts])
  );

  const themeOptions: { value: ThemeMode; label: string; icon: typeof Sun }[] =
    [
      { value: "light", label: tThemes("light"), icon: Sun },
      { value: "dark", label: tThemes("dark"), icon: Moon },
      { value: "system", label: tThemes("system"), icon: Monitor },
    ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={tSettings("title")}
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label={tSettings("close")}
        className="animate-kt-fade fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      {/* Slide-over panel anchored to inline-end */}
      <aside className="animate-kt-drawer-end relative z-10 flex h-full w-full max-w-md flex-col border-s border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-base font-bold text-primary">
            {tSettings("title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tSettings("close")}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-subtle hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Language */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold text-primary">
                {tSettings("language")}
              </h3>
              <p className="text-xs text-muted">{tSettings("languageHelp")}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleLanguageSwitch("fa")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all",
                  locale === "fa"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-page text-secondary hover:border-border-strong"
                )}
              >
                <span>فارسی (RTL)</span>
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch("en")}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all font-en",
                  locale === "en"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-page text-secondary hover:border-border-strong"
                )}
              >
                <span>English (LTR)</span>
              </button>
            </div>
          </section>

          {/* Theme */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-primary">
              {tSettings("theme")}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {themeOptions.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all",
                    theme === value
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-page text-secondary hover:border-border-strong"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Daily Goal */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold text-primary">
                {tGoal("title")}
              </h3>
              <p className="text-xs text-muted">{tGoal("help")}</p>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[5, 10, 15, 20, 30].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setDailyGoalSegments(goal)}
                  className={cn(
                    "rounded-xl border px-2 py-2 font-mono text-xs font-semibold transition-all",
                    dailyGoalSegments === goal
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-page text-secondary hover:border-border-strong"
                  )}
                >
                  {goal}
                </button>
              ))}
            </div>
          </section>

          {/* 9 Accent Colors */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-primary">
              {tSettings("accent")}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_COLORS.map((color) => {
                const selected = accent === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAccent(color)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all",
                      selected
                        ? "border-accent bg-accent-soft text-primary"
                        : "border-border bg-page text-secondary hover:border-border-strong"
                    )}
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: ACCENT_SWATCH_COLORS[color] }}
                    >
                      {selected && <Check className="h-2.5 w-2.5 text-white" />}
                    </span>
                    <span className="truncate">{tAccents(color)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* English Practice Font, Custom Google Font & Sound Effects */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-primary">
              {tSettings("practiceFont")}
            </h3>
            <div className="grid grid-cols-2 gap-2 ltr-isolate">
              {allFonts.map((font) => (
                <button
                  key={font}
                  type="button"
                  onClick={() => setPracticeFont(font)}
                  className={cn(
                    "truncate rounded-xl border px-3 py-2 text-xs font-medium transition-all",
                    practiceFont === font
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-page text-secondary hover:border-border-strong"
                  )}
                >
                  {font}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleApplyCustomFont}
              className="flex items-center gap-2 ltr-isolate"
              dir="ltr"
            >
              <input
                type="text"
                value={fontInput}
                onChange={(e) => setFontInput(e.target.value)}
                placeholder={tSettings("customFontPlaceholder")}
                className="min-w-0 flex-1 rounded-xl border border-border bg-page px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tSettings("customFontApply")}</span>
              </button>
            </form>

            {fontMessage && (
              <p
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium",
                  fontMessage.type === "success"
                    ? "bg-accent-soft text-accent"
                    : "bg-rose-500/10 text-rose-500"
                )}
              >
                {fontMessage.text}
              </p>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-page px-3.5 py-2.5">
              <span className="text-xs font-medium text-primary">
                {tSettings("showTranslationDefault")}
              </span>
              <input
                type="checkbox"
                checked={showTranslation}
                onChange={(e) => setShowTranslation(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </section>

          {/* Sound Effects */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">
                {tSettings("soundsTitle")}
              </h3>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary">
                {tSettings("keySound")}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {KEY_SOUND_PACKS.map((pack) => (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => {
                      setKeySound(pack);
                      playKeySound(pack);
                    }}
                    className={cn(
                      "rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all",
                      keySound === pack
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-page text-secondary hover:border-border-strong"
                    )}
                  >
                    {tSounds(`key.${pack}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary">
                {tSettings("errorSound")}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {ERROR_SOUND_PACKS.map((pack) => (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => {
                      setErrorSound(pack);
                      playErrorSound(pack);
                    }}
                    className={cn(
                      "rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all",
                      errorSound === pack
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-page text-secondary hover:border-border-strong"
                    )}
                  >
                    {tSounds(`error.${pack}`)}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Reading Voice (Web Speech TTS) */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Speech className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">
                {tTts("title")}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={ttsVoiceURI}
                onChange={(e) => setTtsVoiceURI(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-border bg-page px-3 py-2 text-xs text-primary focus:border-accent focus:outline-none ltr-isolate"
              >
                <option value="">{tTts("automatic")}</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  speakEnglish("Hello! Let's practice English together.", {
                    voiceURI: ttsVoiceURI,
                  })
                }
                className="shrink-0 rounded-xl border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
              >
                {tTts("testBtn")}
              </button>
            </div>
          </section>

          {/* AI Explain Provider (BYOK / Local AI) */}
          <section className="space-y-3 rounded-2xl border border-border bg-page p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-primary">
                  {tAi("providerTitle")}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {tAi("providerDesc")}
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {tAi("providerPrivacy")}
              </p>
            </div>

            <select
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value as AiProviderType)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-primary focus:border-accent focus:outline-none"
            >
              {AI_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {tAi(`providers.${p}`)}
                </option>
              ))}
            </select>

            {aiProvider === "ollama" && (
              <p className="text-xs leading-relaxed text-muted">
                {tAi("providerOllamaHint")}
              </p>
            )}

            {aiProvider !== "none" && (
              <div className="space-y-2 ltr-isolate" dir="ltr">
                {aiProvider !== "ollama" && (
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    placeholder={tAi("apiKeyPlaceholder")}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                )}
                {aiProvider === "ollama" && (
                  <input
                    type="url"
                    value={aiBaseUrl}
                    onChange={(e) => setAiBaseUrl(e.target.value)}
                    placeholder="http://localhost:11434/v1"
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                )}
                <input
                  type="text"
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  placeholder={`${tAi("modelPlaceholder")} (${DEFAULT_AI_MODELS[aiProvider]})`}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-primary placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* Local JSON Backup */}
          <section className="space-y-3 rounded-2xl border border-border bg-page p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-primary">
                {tBackup("title")}
              </h3>
              <p className="text-xs leading-relaxed text-muted">
                {tBackup("description")}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{tBackup("exportBtn")}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{tBackup("importBtn")}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {backupMessage && (
              <p
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-medium",
                  backupMessage.type === "success"
                    ? "bg-accent-soft text-accent"
                    : "bg-rose-500/10 text-rose-500"
                )}
              >
                {backupMessage.text}
              </p>
            )}
          </section>

          {/* Danger Zone */}
          {/* Replay intro tour */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-primary">
                {tTour("restartTitle")}
              </h3>
            </div>
            <p className="text-xs text-muted">{tTour("restartDesc")}</p>
            <RestartTourButton
              label={tTour("restart")}
              onClick={onClose}
              className="min-h-[38px] px-3 py-1.5 text-xs"
            />
          </section>

          <section className="space-y-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <h3 className="text-sm font-semibold">
                {tSettings("dangerZone")}
              </h3>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{tSettings("clearData")}</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs leading-relaxed text-secondary">
                  {tSettings("clearConfirmPrompt")}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="flex-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    {tSettings("clearConfirmYes")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-secondary hover:bg-subtle"
                  >
                    {tSettings("clearConfirmCancel")}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
