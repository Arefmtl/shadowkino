"use client";

import { ArrowLeft, ArrowRight, Award, RotateCcw, Target } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { TypingMetrics } from "@/core/typing-engine";
import type { AppLocale } from "@/i18n/routing";

interface LessonCompleteCardProps {
  metrics: TypingMetrics;
  totalLines: number;
  hasNextLesson: boolean;
  mistakeCount?: number;
  onReviewMistakes?: () => void;
  onPracticeAgain: () => void;
  onNextLesson: () => void;
}

function formatDuration(ms: number): string {
  const sec = Math.max(1, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LessonCompleteCard({
  metrics,
  totalLines,
  hasNextLesson,
  mistakeCount = 0,
  onReviewMistakes,
  onPracticeAgain,
  onNextLesson,
}: LessonCompleteCardProps) {
  const t = useTranslations("complete");
  const tWork = useTranslations("workspace");
  const locale = useLocale() as AppLocale;
  const isRtl = locale === "fa";

  return (
    <div className="animate-kt-modal space-y-5 rounded-2xl border border-accent/30 bg-accent-soft/45 p-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-md">
        <Award className="h-6 w-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-lg font-bold text-primary">{t("title")}</h2>
        <p className="text-xs text-secondary">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="text-[11px] text-muted">{tWork("wpm")}</div>
          <div className="mt-0.5 font-mono text-xl font-bold text-accent">
            {metrics.wpm}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="text-[11px] text-muted">{tWork("accuracy")}</div>
          <div className="mt-0.5 font-mono text-xl font-bold text-[var(--typing-correct)]">
            {metrics.accuracy}%
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="text-[11px] text-muted">{t("elapsed")}</div>
          <div className="mt-0.5 font-mono text-xl font-bold text-primary ltr-isolate">
            {formatDuration(metrics.elapsedMs)}
          </div>
        </div>
      </div>

      <p className="text-xs font-medium text-secondary">
        {t("linesCompleted")}: <strong>{totalLines}</strong>
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {mistakeCount > 0 && onReviewMistakes && (
          <button
            type="button"
            onClick={onReviewMistakes}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-400"
          >
            <Target className="h-3.5 w-3.5" />
            <span>{t("practiceMistakes", { count: mistakeCount })}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onPracticeAgain}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t("practiceAgain")}</span>
        </button>

        {hasNextLesson && (
          <button
            type="button"
            onClick={onNextLesson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            <span>{t("nextLesson")}</span>
            {isRtl ? (
              <ArrowLeft className="h-3.5 w-3.5" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
