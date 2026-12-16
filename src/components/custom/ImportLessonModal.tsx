"use client";

import {
  CheckCircle2,
  FileText,
  Film,
  Link2,
  Upload,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { LessonThumbnail } from "@/components/ui/LessonThumbnail";
import { LevelBadge } from "@/components/ui/LevelBadge";
import {
  buildCustomSegments,
  decodeSubtitleBuffer,
  extractYouTubeVideoId,
  inferTitleFromFilename,
} from "@/core/subtitles/parser";
import {
  type CefrLevel,
  LESSON_CATEGORIES,
  type LessonCategory,
  type LessonSourceType,
} from "@/core/types/lesson";
import { cn } from "@/lib/cn";
import { MAX_STORED_BLOB_BYTES, saveCustomLesson } from "@/store/customLessons";

interface ImportLessonModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (lessonId: string) => void;
}

const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readMediaDurationSec(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(
      file.type.startsWith("audio/") ? "audio" : "video"
    );
    el.preload = "metadata";
    const done = (sec: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 60);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(60);
    el.src = url;
  });
}

export function ImportLessonModal({
  open,
  onClose,
  onCreated,
}: ImportLessonModalProps) {
  const t = useTranslations("customLesson");
  const tCat = useTranslations("categories");

  const [sourceType, setSourceType] = useState<LessonSourceType>("local");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [mediaDurationSec, setMediaDurationSec] = useState(60);
  const [persistBlob, setPersistBlob] = useState(true);

  const [youtubeInput, setYoutubeInput] = useState("");
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState<CefrLevel>("B1");
  const [category, setCategory] = useState<LessonCategory>("stories");

  const [enFileName, setEnFileName] = useState("");
  const [enRaw, setEnRaw] = useState("");
  const [faFileName, setFaFileName] = useState("");
  const [faRaw, setFaRaw] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const parsedYtId = useMemo(
    () => extractYouTubeVideoId(youtubeInput),
    [youtubeInput]
  );

  const parsedSegments = useMemo(() => {
    if (!enRaw.trim()) return [];
    return buildCustomSegments(enRaw, faRaw || null);
  }, [enRaw, faRaw]);

  const alignedFaCount = useMemo(
    () =>
      parsedSegments.filter((seg) => seg.translations.fa.trim().length > 0)
        .length,
    [parsedSegments]
  );

  if (!open) return null;

  const isFileTooLargeForDb =
    localFile !== null && localFile.size > MAX_STORED_BLOB_BYTES;

  const handleLocalFileChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setLocalFile(file);
    setPersistBlob(file.size <= MAX_STORED_BLOB_BYTES);
    if (!title.trim()) {
      setTitle(inferTitleFromFilename(file.name));
    }
    const dur = await readMediaDurationSec(file);
    setMediaDurationSec(dur);
  };

  const handleEnSubtitleChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const buf = await file.arrayBuffer();
    const decoded = decodeSubtitleBuffer(buf);
    setEnRaw(decoded);
    setEnFileName(file.name);
    if (!title.trim()) {
      setTitle(inferTitleFromFilename(file.name));
    }
  };

  const handleFaSubtitleChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const buf = await file.arrayBuffer();
    const decoded = decodeSubtitleBuffer(buf);
    setFaRaw(decoded);
    setFaFileName(file.name);
  };

  const canSubmit =
    !saving &&
    parsedSegments.length > 0 &&
    ((sourceType === "local" && localFile !== null) ||
      (sourceType === "youtube" && parsedYtId !== null));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (sourceType === "youtube" && !parsedYtId) {
      setErrorMsg(t("invalidYoutubeUrl"));
      return;
    }
    if (sourceType === "local" && !localFile) {
      setErrorMsg(t("videoFileHint"));
      return;
    }
    if (parsedSegments.length === 0) {
      setErrorMsg(t("noSegmentsError"));
      return;
    }

    setSaving(true);
    try {
      const saved = await saveCustomLesson({
        title: title.trim() || "My Practice Video",
        channel: sourceType === "local" ? t("localBadge") : t("youtubeCustomBadge"),
        category,
        level,
        sourceType,
        youtubeId: parsedYtId ?? undefined,
        durationSec:
          sourceType === "local"
            ? mediaDurationSec
            : Math.ceil(parsedSegments[parsedSegments.length - 1]?.end ?? 60),
        segments: parsedSegments,
        localFile,
        persistBlob: !isFileTooLargeForDb && persistBlob,
      });

      onClose();
      onCreated(saved.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save lesson");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("modalTitle")}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t("close")}
        className="animate-kt-fade fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div className="animate-kt-modal relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border-strong bg-surface shadow-2xl sm:max-h-[86vh] sm:rounded-3xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-primary">
              {t("modalTitle")}
            </h2>
            <p className="text-xs text-muted">{t("modalSubtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-subtle hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5"
        >
          {/* Source Switcher Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-page p-1.5">
            <button
              type="button"
              onClick={() => {
                setSourceType("local");
                setErrorMsg(null);
              }}
              className={cn(
                "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                sourceType === "local"
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-secondary hover:text-primary"
              )}
            >
              <Film className="h-4 w-4" />
              <span>{t("localTab")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceType("youtube");
                setErrorMsg(null);
              }}
              className={cn(
                "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                sourceType === "youtube"
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-secondary hover:text-primary"
              )}
            >
              <Link2 className="h-4 w-4" />
              <span>{t("youtubeTab")}</span>
            </button>
          </div>

          {/* Media Source Input */}
          {sourceType === "local" ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-primary">
                {t("videoFileLabel")}
              </label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong bg-page px-4 py-5 text-center transition-colors hover:border-accent">
                <Upload className="h-5 w-5 text-accent" />
                <span className="text-xs font-semibold text-primary">
                  {localFile
                    ? `${localFile.name} (${formatBytes(localFile.size)})`
                    : t("videoFileHint")}
                </span>
                <input
                  type="file"
                  accept="video/*,audio/*,.mp4,.webm,.mov,.mkv,.mp3,.m4a,.wav,.ogg"
                  onChange={(e) =>
                    void handleLocalFileChange(e.target.files?.[0])
                  }
                  className="hidden"
                />
              </label>

              {localFile && (
                <div className="rounded-xl border border-border bg-page px-3.5 py-2.5 text-xs">
                  {isFileTooLargeForDb ? (
                    <p className="text-amber-600 dark:text-amber-400">
                      {t("largeFileNotice")}
                    </p>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-2 text-secondary">
                      <input
                        type="checkbox"
                        checked={persistBlob}
                        onChange={(e) => setPersistBlob(e.target.checked)}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <span>{t("saveBlobLabel")}</span>
                    </label>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-primary">
                {t("youtubeUrlLabel")}
              </label>
              <input
                type="text"
                dir="ltr"
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
                placeholder={t("youtubeUrlPlaceholder")}
                className="w-full rounded-xl border border-border bg-page px-3.5 py-2.5 font-mono text-base text-primary placeholder:text-muted focus:border-accent focus:outline-none sm:text-xs"
              />

              {youtubeInput.trim().length > 0 && !parsedYtId && (
                <p className="text-xs text-rose-500">
                  {t("invalidYoutubeUrl")}
                </p>
              )}

              {parsedYtId && (
                <div className="flex items-center gap-3 rounded-2xl border border-border bg-page p-2.5">
                  <LessonThumbnail
                    youtubeId={parsedYtId}
                    title={title || parsedYtId}
                    category={category}
                    className="h-14 w-24 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-mono font-bold text-primary ltr-isolate">
                      {parsedYtId}
                    </p>
                    <p className="text-muted">{t("youtubeCustomBadge")}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Subtitle Pickers (English required, Persian optional) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-primary">
                {t("enSubLabel")}
              </label>
              <label
                className={cn(
                  "flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors",
                  enFileName
                    ? "border-accent bg-accent-soft/40 text-primary"
                    : "border-border bg-page text-secondary hover:border-border-strong"
                )}
              >
                <FileText className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate font-en ltr-isolate">
                  {enFileName || t("enSubHint")}
                </span>
                <input
                  type="file"
                  accept=".srt,.vtt,text/vtt,application/x-subrip"
                  onChange={(e) =>
                    void handleEnSubtitleChange(e.target.files?.[0])
                  }
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-primary">
                {t("faSubLabel")}
              </label>
              <label
                className={cn(
                  "flex min-h-[48px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors",
                  faFileName
                    ? "border-accent bg-accent-soft/40 text-primary"
                    : "border-border bg-page text-secondary hover:border-border-strong"
                )}
              >
                <FileText className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate font-en ltr-isolate">
                  {faFileName || t("faSubHint")}
                </span>
                <input
                  type="file"
                  accept=".srt,.vtt,text/vtt,application/x-subrip"
                  onChange={(e) =>
                    void handleFaSubtitleChange(e.target.files?.[0])
                  }
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Parsed Segment Preview */}
          {enRaw && (
            <div className="space-y-2 rounded-2xl border border-border bg-page p-3.5 text-xs">
              {parsedSegments.length === 0 ? (
                <p className="text-rose-500">{t("noSegmentsError")}</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                    <CheckCircle2 className="h-4 w-4 text-[var(--typing-correct)]" />
                    <span>
                      {t("parsedSegments", { count: parsedSegments.length })}
                    </span>
                    {faRaw && (
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] text-accent">
                        {t("alignedPersian", { count: alignedFaCount })}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold text-muted">
                    {t("previewTitle")}:
                  </p>
                  <div className="space-y-1.5">
                    {parsedSegments.slice(0, 2).map((seg) => (
                      <div
                        key={seg.id}
                        className="rounded-xl border border-border bg-surface p-2"
                      >
                        <p className="font-en text-xs text-primary ltr-isolate text-start">
                          {seg.text}
                        </p>
                        {seg.translations.fa && (
                          <p
                            dir="rtl"
                            className="mt-1 font-fa text-xs text-secondary text-right"
                          >
                            {seg.translations.fa}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Lesson Metadata */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-primary">
                {t("titleLabel")}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("titlePlaceholder")}
                className="w-full rounded-xl border border-border bg-page px-3.5 py-2 text-base text-primary placeholder:text-muted focus:border-accent focus:outline-none sm:text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-primary">
                  {t("levelLabel")}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevel(lvl)}
                      className={cn(
                        "rounded-xl p-0.5 transition-all",
                        level === lvl
                          ? "ring-2 ring-accent ring-offset-2 ring-offset-surface"
                          : "opacity-65 hover:opacity-100"
                      )}
                    >
                      <LevelBadge level={lvl} size="sm" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-primary">
                  {t("categoryLabel")}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LessonCategory)}
                  className="w-full rounded-xl border border-border bg-page px-3 py-2 text-xs font-medium text-primary focus:border-accent focus:outline-none"
                >
                  {LESSON_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {tCat(cat)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
              {errorMsg}
            </p>
          )}

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-border px-4 py-2 text-xs font-semibold text-secondary hover:text-primary"
            >
              {t("close")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t("submitBtn")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
