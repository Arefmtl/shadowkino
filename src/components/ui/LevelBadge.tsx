"use client";

import { useTranslations } from "next-intl";
import type { CefrLevel } from "@/core/types/lesson";
import { cn } from "@/lib/cn";

const LEVEL_STYLES: Record<CefrLevel, string> = {
  A1: "bg-emerald-600 text-white border-emerald-300/60 shadow-sm shadow-emerald-950/20",
  A2: "bg-emerald-600 text-white border-emerald-300/60 shadow-sm shadow-emerald-950/20",
  B1: "bg-sky-600 text-white border-sky-300/60 shadow-sm shadow-sky-950/20",
  B2: "bg-violet-600 text-white border-violet-300/60 shadow-sm shadow-violet-950/20",
  C1: "bg-amber-600 text-white border-amber-300/60 shadow-sm shadow-amber-950/20",
  C2: "bg-rose-600 text-white border-rose-300/60 shadow-sm shadow-rose-950/20",
};

const SIZE_STYLES = {
  sm: "px-2 py-0.5 text-[11px] font-extrabold tracking-wide rounded-md",
  md: "px-2.5 py-1 text-xs font-extrabold tracking-wide rounded-lg",
  lg: "px-3 py-1 text-xs sm:text-sm font-extrabold tracking-wide rounded-xl",
} as const;

interface LevelBadgeProps {
  level: CefrLevel;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

/**
 * Color-coded, high-contrast CEFR level badge so difficulty stands out
 * immediately across video cards, workspaces, and progress lists.
 */
export function LevelBadge({
  level,
  size = "md",
  showLabel = false,
  className,
}: LevelBadgeProps) {
  const tLevels = useTranslations("levels");

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 border leading-none select-none",
        LEVEL_STYLES[level],
        SIZE_STYLES[size],
        className
      )}
    >
      <span className="font-en ltr-isolate">{level}</span>
      {showLabel && (
        <>
          <span className="opacity-75">•</span>
          <span className="font-semibold opacity-95">{tLevels(level)}</span>
        </>
      )}
    </span>
  );
}
