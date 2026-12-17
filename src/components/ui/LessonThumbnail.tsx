/* eslint-disable @next/next/no-img-element */
"use client";

import { Film, Play } from "lucide-react";
import { useState, type SyntheticEvent } from "react";
import type {
  CefrLevel,
  LessonCategory,
  LessonSourceType,
} from "@/core/types/lesson";
import { cn } from "@/lib/cn";

const CATEGORY_GRADIENTS: Record<LessonCategory, string> = {
  "ted-talks": "from-rose-500/80 via-orange-500/70 to-amber-500/80",
  career: "from-sky-600/80 via-indigo-600/75 to-slate-800/85",
  science: "from-emerald-600/80 via-teal-600/75 to-cyan-700/85",
  "tech-coding": "from-violet-600/80 via-indigo-600/75 to-blue-700/85",
  stories: "from-amber-500/80 via-rose-500/75 to-purple-700/85",
  "daily-life": "from-teal-500/80 via-emerald-500/75 to-lime-600/80",
  music: "from-fuchsia-600/80 via-pink-500/75 to-rose-600/85",
  "movies-tv": "from-red-600/80 via-rose-600/75 to-slate-900/85",
  interviews: "from-cyan-600/80 via-blue-600/75 to-indigo-800/85",
};

interface LessonThumbnailProps {
  youtubeId: string;
  sourceType?: LessonSourceType;
  title: string;
  category: LessonCategory;
  level?: CefrLevel;
  className?: string;
  imgClassName?: string;
  showBadge?: boolean;
}

/**
 * Loads YouTube video thumbnails directly from the client browser so proxies or
 * VPNs work reliably, detects YouTube's gray 120x90 placeholder, and falls back
 * cleanly to a branded category cover for local files or blocked images.
 */
export function LessonThumbnail({
  youtubeId,
  sourceType = "youtube",
  title,
  category,
  level,
  className,
  imgClassName,
  showBadge = false,
}: LessonThumbnailProps) {
  const isLocalMedia =
    sourceType === "local" || youtubeId === "local-media" || !youtubeId;
  const [fallbackState, setFallbackState] = useState<{
    youtubeId: string;
    step: number;
  }>({
    youtubeId,
    step: 0,
  });

  const activeStep =
    fallbackState.youtubeId === youtubeId ? fallbackState.step : 0;

  const sources = isLocalMedia
    ? []
    : [
        `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
        `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`,
      ];

  const advanceFallback = () => {
    setFallbackState((prev) => ({
      youtubeId,
      step: prev.youtubeId === youtubeId ? prev.step + 1 : 1,
    }));
  };

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.naturalWidth <= 120 && img.naturalHeight <= 90) {
      advanceFallback();
    }
  };

  const currentSrc = sources[activeStep];

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-surface-muted",
        className
      )}
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={advanceFallback}
          onLoad={handleLoad}
          className={cn("h-full w-full object-cover", imgClassName)}
        />
      ) : (
        <div
          className={cn(
            "flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br p-3 text-center text-white",
            CATEGORY_GRADIENTS[category]
          )}
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
            {isLocalMedia ? (
              <Film className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </span>
          <span className="line-clamp-2 max-w-[14rem] text-[11px] font-semibold leading-snug text-white/95">
            {title}
          </span>
        </div>
      )}

      {showBadge && level && (
        <span className="ltr-isolate pointer-events-none absolute start-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
          {level}
        </span>
      )}
    </div>
  );
}
