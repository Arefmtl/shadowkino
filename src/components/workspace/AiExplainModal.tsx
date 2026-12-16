"use client";

import {
  ChevronLeft,
  ChevronRight,
  GripHorizontal,
  Loader2,
  RefreshCw,
  Settings,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type AiProviderConfig,
  resolveSegmentExplanation,
} from "@/core/ai/explainService";
import { speakEnglish, stopSpeaking } from "@/core/audio/speechEngine";
import type {
  LessonSegment,
  SegmentExplanation,
  UiLocale,
} from "@/core/types/lesson";
import { cn } from "@/lib/cn";
import { usePreferencesStore } from "@/store/preferences";

interface AiExplainModalProps {
  open: boolean;
  lessonId: string;
  lessonTitle: string;
  segment: LessonSegment;
  segmentIndex: number;
  totalSegments: number;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onClose: () => void;
}

interface AsyncExplainState {
  key: string;
  explanation: SegmentExplanation | null;
  source: "bundled" | "cache" | "live" | "none";
  error: string | null;
}

export function AiExplainModal({
  open,
  lessonId,
  lessonTitle,
  segment,
  segmentIndex,
  totalSegments,
  onPrevSegment,
  onNextSegment,
  onClose,
}: AiExplainModalProps) {
  const t = useTranslations("aiExplain");
  const tHome = useTranslations("home");
  const locale = useLocale() as UiLocale;
  const isRtl = locale === "fa";

  const ttsVoiceURI = usePreferencesStore((s) => s.ttsVoiceURI);
  const aiProvider = usePreferencesStore((s) => s.aiProvider);
  const aiApiKey = usePreferencesStore((s) => s.aiApiKey);
  const aiModel = usePreferencesStore((s) => s.aiModel);
  const aiBaseUrl = usePreferencesStore((s) => s.aiBaseUrl);

  const [refreshNonce, setRefreshNonce] = useState(0);
  const [asyncState, setAsyncState] = useState<AsyncExplainState | null>(null);

  // Draggable window offset from initial center-right/bottom position
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const bundled = segment.explain?.[locale] ?? segment.explain?.en ?? null;
  const scopeKey = `${lessonId}:${segment.id}:${locale}:${aiProvider}:${refreshNonce}`;

  useEffect(() => {
    if (!open) return;
    if (bundled && refreshNonce === 0) return;

    let cancelled = false;
    const config: AiProviderConfig = {
      provider: aiProvider,
      apiKey: aiApiKey,
      model: aiModel,
      baseUrl: aiBaseUrl,
    };

    resolveSegmentExplanation({
      lessonId,
      lessonTitle,
      segment,
      locale,
      config,
      forceRefresh: refreshNonce > 0,
    })
      .then((res) => {
        if (cancelled) return;
        setAsyncState({
          key: scopeKey,
          explanation: res.explanation,
          source: res.source,
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setAsyncState({
          key: scopeKey,
          explanation: bundled,
          source: bundled ? "bundled" : "none",
          error: err instanceof Error ? err.message : t("error"),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    bundled,
    refreshNonce,
    scopeKey,
    lessonId,
    lessonTitle,
    segment,
    locale,
    aiProvider,
    aiApiKey,
    aiModel,
    aiBaseUrl,
    t,
  ]);

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      stopSpeaking();
    };
  }, [open, onClose]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originX: offset.x,
        originY: offset.y,
      };
    },
    [offset.x, offset.y]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setOffset({
        x: Math.max(-420, Math.min(420, dragRef.current.originX + dx)),
        y: Math.max(-320, Math.min(320, dragRef.current.originY + dy)),
      });
    },
    []
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  if (!open) return null;

  const resolvedAsync = asyncState?.key === scopeKey ? asyncState : null;
  const isLoading =
    (!bundled || refreshNonce > 0) &&
    resolvedAsync === null &&
    (refreshNonce > 0 || aiProvider !== "none");

  const activeExplanation =
    resolvedAsync?.explanation ?? (refreshNonce === 0 ? bundled : null);
  const errorMessage = resolvedAsync?.error ?? null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="false"
      aria-label={t("title")}
    >
      <div
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        }}
        className="pointer-events-auto animate-kt-modal flex max-h-[84dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border-strong bg-surface shadow-2xl sm:max-h-[82vh] sm:rounded-3xl"
      >
        {/* Draggable Header */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="flex cursor-grab items-center justify-between gap-2 border-b border-border bg-page/90 px-4 py-3 select-none active:cursor-grabbing"
        >
          <div className="flex items-center gap-2">
            <GripHorizontal className="h-4 w-4 text-muted" />
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="text-sm font-bold text-primary">{t("title")}</span>
            <span className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
              {segmentIndex + 1}/{totalSegments}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={segmentIndex === 0}
              onClick={() => {
                setRefreshNonce(0);
                onPrevSegment();
              }}
              title={tHome("prevSegment")}
              className="rounded-lg p-1.5 text-secondary transition-colors hover:bg-subtle hover:text-primary disabled:opacity-35"
            >
              {isRtl ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              disabled={segmentIndex >= totalSegments - 1}
              onClick={() => {
                setRefreshNonce(0);
                onNextSegment();
              }}
              title={tHome("nextSegment")}
              className="rounded-lg p-1.5 text-secondary transition-colors hover:bg-subtle hover:text-primary disabled:opacity-35"
            >
              {isRtl ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>

            {aiProvider !== "none" && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setRefreshNonce((n) => n + 1)}
                title={t("generateBtn")}
                className="rounded-lg p-1.5 text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
              >
                <RefreshCw
                  className={cn("h-4 w-4", isLoading && "animate-spin")}
                />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-subtle hover:text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Sentence + TTS Listen */}
          <div className="space-y-2 rounded-2xl border border-border bg-page p-4">
            <div className="flex items-start justify-between gap-3">
              <p
                dir="ltr"
                className="ltr-isolate flex-1 text-left font-en text-base font-bold leading-relaxed text-primary"
              >
                {segment.text}
              </p>
              <button
                type="button"
                onClick={() =>
                  speakEnglish(segment.text, { voiceURI: ttsVoiceURI })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>{t("listen")}</span>
              </button>
            </div>
            <p
              dir="rtl"
              className="font-fa text-right text-xs leading-relaxed text-secondary"
            >
              {segment.translations.fa}
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              <span>{t("loading")}</span>
            </div>
          ) : errorMessage ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-400">
              {errorMessage}
            </div>
          ) : !activeExplanation ? (
            <div className="space-y-2 rounded-2xl border border-dashed border-border-strong bg-page p-5 text-center">
              <Settings className="mx-auto h-6 w-6 text-muted" />
              <p className="text-xs font-semibold text-primary">
                {t("noCachedTitle")}
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {t("noCachedDesc")}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeExplanation.chunks.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-muted">
                    {t("chunksTitle")}
                  </h3>
                  {activeExplanation.chunks.map((chunk) => (
                    <div
                      key={chunk.phrase}
                      className="rounded-2xl border border-border bg-page p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="ltr-isolate font-en text-sm font-bold text-accent">
                            {chunk.phrase}
                          </span>
                          <span className="rounded-md bg-subtle px-2 py-0.5 font-en text-[11px] font-medium text-muted ltr-isolate">
                            {chunk.pos}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakEnglish(chunk.phrase, {
                              voiceURI: ttsVoiceURI,
                            })
                          }
                          title={t("listen")}
                          className="rounded-lg p-1.5 text-accent transition-colors hover:bg-accent-soft"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold text-primary">
                        {chunk.meaning}
                      </p>
                      {chunk.usage && (
                        <p className="mt-1 text-xs leading-relaxed text-muted">
                          {chunk.usage}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeExplanation.grammar && (
                <div className="rounded-2xl border border-border bg-page p-3.5 text-xs leading-relaxed text-secondary">
                  <span className="font-bold text-primary">
                    {tHome("grammarLabel")}:{" "}
                  </span>
                  {activeExplanation.grammar}
                </div>
              )}

              {activeExplanation.nuance && (
                <div className="rounded-2xl border border-border bg-page p-3.5 text-xs leading-relaxed text-secondary">
                  <span className="font-bold text-primary">
                    {tHome("nuanceLabel")}:{" "}
                  </span>
                  {activeExplanation.nuance}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
