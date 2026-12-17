"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { LessonSegment } from "@/core/types/lesson";
import { cn } from "@/lib/cn";

interface WatchTranscriptProps {
  segments: LessonSegment[];
  activeIndex: number;
  showTranslation: boolean;
  onSelectSegment: (index: number) => void;
  onExplainSegment: (index: number) => void;
  onLookupWord?: (word: string, segmentIndex: number) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function WatchTranscript({
  segments,
  activeIndex,
  showTranslation,
  onSelectSegment,
  onExplainSegment,
  onLookupWord,
}: WatchTranscriptProps) {
  const t = useTranslations("watchMode");
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [activeIndex]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-primary">{t("title")}</h2>
        <span className="text-xs text-muted">{t("clickLineToSeek")}</span>
      </div>

      <div className="max-h-[420px] space-y-2 overflow-y-auto pe-1">
        {segments.map((segment, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={segment.id}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              className={cn(
                "group rounded-2xl border p-3.5 transition-all",
                isActive
                  ? "border-accent bg-accent-soft/60 shadow-sm"
                  : "border-border bg-page hover:border-border-strong"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectSegment(index)}
                    className="flex items-center gap-2 text-start"
                  >
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ltr-isolate",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "bg-subtle text-muted"
                      )}
                    >
                      {formatTime(segment.start)}
                    </span>
                    <span className="text-[11px] text-muted">
                      #{index + 1}
                    </span>
                  </button>

                  <p
                    dir="ltr"
                    onClick={() => onSelectSegment(index)}
                    className="ltr-isolate cursor-pointer text-left font-en text-sm font-semibold leading-relaxed text-primary sm:text-base"
                  >
                    {segment.text.split(/(\s+)/).map((part, partIdx) =>
                      part.trim() && onLookupWord ? (
                        <span
                          key={partIdx}
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onLookupWord(part, index);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.stopPropagation();
                              onLookupWord(part, index);
                            }
                          }}
                          className="rounded-sm underline decoration-transparent decoration-dotted underline-offset-4 transition-colors hover:bg-accent-soft hover:decoration-accent focus-visible:bg-accent-soft"
                        >
                          {part}
                        </span>
                      ) : (
                        <span key={partIdx}>{part}</span>
                      )
                    )}
                  </p>

                  {showTranslation && segment.translations.fa.trim().length > 0 && (
                    <p
                      dir="rtl"
                      onClick={() => onSelectSegment(index)}
                      className="cursor-pointer font-fa text-right text-xs leading-relaxed text-secondary sm:text-sm"
                    >
                      {segment.translations.fa}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onExplainSegment(index)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-soft"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t("explainBtn")}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
