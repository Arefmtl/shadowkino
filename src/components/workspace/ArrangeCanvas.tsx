"use client";

import { CheckCircle2, Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import type { ArrangeState } from "@/core/typing-engine";
import { cn } from "@/lib/cn";

interface ArrangeCanvasProps {
  state: ArrangeState;
  practiceFont: string;
  onPlaceTile: (tileId: string) => void;
  onHint: () => void;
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

export function ArrangeCanvas({
  state,
  practiceFont,
  onPlaceTile,
  onHint,
  variant = "surface",
  enlarged = false,
}: ArrangeCanvasProps) {
  const tArr = useTranslations("arrange");
  const tWork = useTranslations("workspace");
  const [isDragOver, setIsDragOver] = useState(false);

  const isOverlay = variant === "overlay";
  const placedSet = useMemo(
    () => new Set(state.placedTileIds),
    [state.placedTileIds]
  );

  const placedTiles = useMemo(
    () =>
      state.placedTileIds
        .map((id) => state.tiles.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => t !== undefined),
    [state.placedTileIds, state.tiles]
  );

  const remainingTiles = useMemo(
    () => state.tiles.filter((t) => !placedSet.has(t.id)),
    [state.tiles, placedSet]
  );

  useEffect(() => {
    if (state.isCompleted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "h") {
        e.preventDefault();
        onHint();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      const matched = remainingTiles.find(
        (tile) => tile.hotkey.toLowerCase() === key
      );
      if (matched) {
        e.preventDefault();
        onPlaceTile(matched.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onHint, onPlaceTile, remainingTiles, state.isCompleted]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const tileId = e.dataTransfer.getData("text/plain");
    if (tileId) {
      onPlaceTile(tileId);
    }
  };

  return (
    <div
      dir="ltr"
      className={cn(
        "ltr-isolate space-y-4 text-left",
        isOverlay ? "text-white" : "text-primary"
      )}
    >
      {/* Sentence Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        style={{ fontFamily: getPracticeFontFamily(practiceFont) }}
        className={cn(
          "min-h-[76px] rounded-2xl border-2 border-dashed p-3.5 transition-colors",
          isDragOver
            ? "border-accent bg-accent-soft/40"
            : isOverlay
              ? "border-white/25 bg-white/5"
              : "border-border-strong bg-surface",
          enlarged ? "text-lg sm:text-xl" : "text-base sm:text-lg"
        )}
      >
        {placedTiles.length === 0 ? (
          <p
            className={cn(
              "font-sans text-xs font-medium",
              isOverlay ? "text-white/60" : "text-muted"
            )}
          >
            {tArr("dropzonePlaceholder")}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {placedTiles.map((tile) => (
              <span
                key={tile.id}
                className={cn(
                  "inline-flex items-center rounded-xl border px-3 py-1.5 font-semibold shadow-xs",
                  isOverlay
                    ? "border-teal-400/40 bg-teal-500/20 text-teal-100"
                    : "border-[var(--typing-correct)]/40 bg-teal-500/10 text-[var(--typing-correct)]"
                )}
              >
                {tile.text}
              </span>
            ))}

            {!state.isCompleted && (
              <span
                className={cn(
                  "inline-flex h-8 w-14 items-center justify-center rounded-xl border border-dashed text-xs",
                  isOverlay
                    ? "border-white/30 text-white/40"
                    : "border-accent/50 text-accent/60"
                )}
              >
                ...
              </span>
            )}
          </div>
        )}
      </div>

      {/* Shuffled Tile Bank or Completion Banner */}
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
          <span>{tWork("completedBanner")}</span>
        </div>
      ) : (
        <div className="space-y-3">
          <div
            style={{ fontFamily: getPracticeFontFamily(practiceFont) }}
            className="flex flex-wrap items-center gap-2"
          >
            {remainingTiles.map((tile) => {
              const isWrong = state.wrongTileId === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", tile.id)
                  }
                  onClick={() => onPlaceTile(tile.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-all active:scale-95",
                    isWrong
                      ? "border-[var(--typing-error)] bg-rose-500/15 text-[var(--typing-error)]"
                      : isOverlay
                        ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                        : "border-border-strong bg-surface text-primary hover:border-accent hover:bg-accent-soft/50"
                  )}
                >
                  <kbd
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase",
                      isOverlay
                        ? "bg-white/20 text-white"
                        : "bg-subtle text-accent"
                    )}
                  >
                    {tile.hotkey}
                  </kbd>
                  <span>{tile.text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={isOverlay ? "text-white/70" : "text-muted"}>
              {tArr("progress", {
                placed: state.placedTileIds.length,
                total: state.expectedTexts.length,
                mistakes: state.mistakes,
              })}
            </span>

            <button
              type="button"
              onClick={onHint}
              title={`${tWork("hint")} (Ctrl+H)`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                isOverlay
                  ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                  : "border-border-strong bg-surface text-accent hover:bg-accent-soft"
              )}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{tWork("hint")}</span>
              <span className="hidden rounded bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-muted sm:inline">
                Ctrl+H
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
