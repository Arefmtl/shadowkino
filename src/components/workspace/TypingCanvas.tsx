"use client";

import { CheckCircle2, Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { PlayerPlaybackState } from "@/core/player/types";
import type { SegmentTypingState } from "@/core/typing-engine";
import { cn } from "@/lib/cn";

interface TypingCanvasProps {
  state: SegmentTypingState;
  practiceFont: string;
  blurUpcoming: boolean;
  maskMode?: "none" | "fill" | "write";
  focusSignal?: number;
  playbackState?: PlayerPlaybackState;
  onWordInput: (value: string) => void;
  onCommitWord: () => void;
  onRequestHint?: () => void;
  onLookupWord?: (word: string) => void;
  variant?: "surface" | "overlay";
  enlarged?: boolean;
}

function getPracticeFontFamily(fontName: string): string {
  if (fontName === "JetBrains Mono") {
    return "var(--font-mono), ui-monospace, monospace";
  }
  if (fontName === "Inter") {
    return "var(--font-en), system-ui, sans-serif";
  }
  return `"${fontName}", var(--font-en), system-ui, sans-serif`;
}

export function TypingCanvas({
  state,
  practiceFont,
  blurUpcoming,
  maskMode = "none",
  focusSignal = 0,
  playbackState = "idle",
  onWordInput,
  onCommitWord,
  onRequestHint,
  onLookupWord,
  variant = "surface",
  enlarged = false,
}: TypingCanvasProps) {
  const t = useTranslations("workspace");
  const inputRef = useRef<HTMLInputElement>(null);

  const activeWord =
    state.activeWordIndex >= 0 ? state.words[state.activeWordIndex] : null;
  const activeWordState =
    state.activeWordIndex >= 0
      ? state.wordStates[state.activeWordIndex]
      : null;

  const isOverlay = variant === "overlay";
  const wordReadyToCommit =
    !state.isCompleted &&
    activeWord !== null &&
    activeWordState !== null &&
    activeWordState.input.length === activeWord.requiredTarget.length &&
    activeWordState.charStatuses.every(
      (s) => s === "correct" || s === "corrected"
    );

  // Re-focus input whenever segment changes or video pauses/stops
  useEffect(() => {
    if (state.isCompleted) return;
    if (document.querySelector('[role="dialog"]')) return;

    const focusInput = () => {
      if (document.querySelector('[role="dialog"]')) return;
      try {
        window.focus();
      } catch {
        // Ignore cross-frame focus errors
      }
      inputRef.current?.focus({ preventScroll: true });
    };

    focusInput();
    const timer = window.setTimeout(focusInput, 60);
    return () => window.clearTimeout(timer);
  }, [focusSignal, playbackState, state.segmentId, state.isCompleted]);

  const handleContainerClick = () => {
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      onCommitWord();
      return;
    }
    if (e.key === "Backspace" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onWordInput("");
      return;
    }
    if (
      maskMode !== "none" &&
      onRequestHint &&
      e.key.toLowerCase() === "h" &&
      (e.ctrlKey || e.metaKey)
    ) {
      e.preventDefault();
      onRequestHint();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.endsWith(" ")) {
      const trimmed = val.slice(0, -1);
      if (trimmed.length > 0 && trimmed !== activeWordState?.input) {
        onWordInput(trimmed);
      }
      onCommitWord();
      return;
    }
    onWordInput(val);
  };

  return (
    <div
      onClick={handleContainerClick}
      className={cn(
        "space-y-4",
        isOverlay ? "text-white" : "text-primary"
      )}
    >
      {/* Isolated LTR Subtitle Words */}
      <div
        dir="ltr"
        style={{ fontFamily: getPracticeFontFamily(practiceFont) }}
        className={cn(
          "ltr-isolate flex flex-wrap items-baseline gap-x-2.5 gap-y-2 text-left font-semibold leading-relaxed",
          enlarged ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
        )}
      >
        {state.words.map((word, wordIdx) => {
          const wState = state.wordStates[wordIdx];
          const isCurrent =
            !state.isCompleted && wordIdx === state.activeWordIndex;
          const isUpcomingActive =
            !state.isCompleted &&
            word.isActive &&
            wordIdx > state.activeWordIndex;

          if (!word.isActive) {
            return (
              <span
                key={`${wordIdx}-${word.raw}`}
                className={cn(
                  "rounded px-0.5",
                  isOverlay ? "text-white/60" : "text-muted"
                )}
              >
                {word.raw}
              </span>
            );
          }

          let reqCounter = -1;
          const isMasked = maskMode !== "none";
          const revealedCount = state.revealedHints[wordIdx] ?? 0;
          const overflow =
            isCurrent && wState.input.length > word.requiredTarget.length
              ? wState.input.slice(word.requiredTarget.length)
              : "";
          const canLookup =
            Boolean(onLookupWord) &&
            (state.isCompleted || wordIdx < state.activeWordIndex);

          return (
            <span
              key={`${wordIdx}-${word.raw}`}
              onClick={
                canLookup
                  ? (e) => {
                      e.stopPropagation();
                      onLookupWord?.(word.raw);
                    }
                  : undefined
              }
              className={cn(
                "inline-flex items-baseline rounded-md px-1 py-0.5 transition-all duration-150",
                canLookup &&
                  "cursor-pointer underline decoration-dotted decoration-1 underline-offset-4 hover:bg-accent-soft/60",
                isCurrent &&
                  (isOverlay
                    ? "bg-white/15 ring-1 ring-white/30"
                    : "bg-accent-soft/75 ring-1 ring-[var(--accent-ring)]"),
                !isMasked &&
                  isUpcomingActive &&
                  blurUpcoming &&
                  "blur-[4px] opacity-60 select-none"
              )}
            >
              {word.chars.map((ch) => {
                if (ch.isSkipped) {
                  return (
                    <span
                      key={ch.indexInWord}
                      className={
                        isOverlay ? "text-white/45" : "text-muted/65"
                      }
                    >
                      {ch.raw}
                    </span>
                  );
                }

                reqCounter += 1;
                const status = wState.charStatuses[reqCounter] ?? "pending";
                const isCaret =
                  isCurrent && reqCounter === wState.input.length;
                const isRevealedHint =
                  isMasked &&
                  status === "pending" &&
                  reqCounter < revealedCount;
                const displayChar =
                  isMasked && status === "pending" && !isRevealedHint
                    ? "•"
                    : ch.raw;

                return (
                  <span
                    key={ch.indexInWord}
                    className={cn(
                      "transition-colors duration-75",
                      status === "correct" && "text-[var(--typing-correct)]",
                      status === "corrected" &&
                        "text-[var(--typing-corrected)]",
                      status === "error" &&
                        "rounded-[2px] bg-rose-500/15 text-[var(--typing-error)] underline decoration-2 underline-offset-4",
                      status === "pending" &&
                        (isRevealedHint
                          ? "text-accent"
                          : isOverlay
                            ? isCurrent
                              ? "text-white"
                              : "text-white/75"
                            : isCurrent
                              ? "text-primary"
                              : "text-secondary"),
                      isCaret && "border-b-2 border-[var(--accent)]"
                    )}
                  >
                    {displayChar}
                  </span>
                );
              })}

              {overflow && (
                <span className="text-[var(--typing-error)] underline decoration-2 underline-offset-4">
                  {overflow}
                </span>
              )}
            </span>
          );
        })}
      </div>

      {/* Per-Word Clearing Input */}
      <div className="ltr-isolate space-y-2" dir="ltr">
        {state.isCompleted ? (
          <div
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold",
              isOverlay
                ? "border-teal-400/40 bg-teal-500/20 text-teal-200"
                : "border-[var(--typing-correct)]/35 bg-teal-500/10 text-[var(--typing-correct)]"
            )}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{t("completedBanner")}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="relative flex flex-1 items-center">
              <input
                ref={inputRef}
                type="text"
                dir="ltr"
                enterKeyHint="next"
                inputMode="text"
                value={activeWordState?.input ?? ""}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                aria-label={t("inputLabel")}
                placeholder={t("inputPlaceholder")}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className={cn(
                  "w-full rounded-xl border py-2.5 pe-24 ps-3.5 font-mono text-base transition-colors focus:outline-none sm:text-sm",
                  isOverlay
                    ? "border-white/25 bg-white/10 text-white placeholder:text-white/55 focus:border-white/60"
                    : "border-border-strong bg-surface text-primary placeholder:text-muted/80 focus:border-accent"
                )}
              />
              {wordReadyToCommit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCommitWord();
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-2 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground transition-transform active:scale-95"
                >
                  {t("spaceHint")}
                </button>
              )}
            </div>

            {maskMode !== "none" && onRequestHint && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestHint();
                  inputRef.current?.focus({ preventScroll: true });
                }}
                title={`${t("hint")} (Ctrl+H)`}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors",
                  isOverlay
                    ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                    : "border-border-strong bg-surface text-accent hover:bg-accent-soft"
                )}
              >
                <Lightbulb className="h-4 w-4" />
                <span>{t("hint")}</span>
                <span className="hidden rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-muted sm:inline">
                  Ctrl+H
                </span>
              </button>
            )}
          </div>
        )}

        {!isOverlay && (
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--typing-correct)]" />
              {t("legendCorrect")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--typing-error)]" />
              {t("legendError")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--typing-corrected)]" />
              {t("legendCorrected")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
