"use client";

import { Clock, Play, Plus, Search, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { LessonThumbnail } from "@/components/ui/LessonThumbnail";
import { LevelBadge } from "@/components/ui/LevelBadge";
import {
  CEFR_LEVELS,
  type CefrLevel,
  type DurationBucket,
  LESSON_CATEGORIES,
  type LessonCategory,
  type LessonSummary,
  matchesDurationBucket,
} from "@/core/types/lesson";
import { cn } from "@/lib/cn";
import { useFavorites } from "@/store/useFavorites";

interface LessonPickerModalProps {
  open: boolean;
  lessons: LessonSummary[];
  activeLessonId: string;
  onSelectLesson: (lessonId: string) => void;
  onOpenImport?: () => void;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LessonPickerModal({
  open,
  lessons,
  activeLessonId,
  onSelectLesson,
  onOpenImport,
  onClose,
}: LessonPickerModalProps) {
  const tPicker = useTranslations("lessonPicker");
  const tCat = useTranslations("categories");
  const tLib = useTranslations("library");
  const tCustom = useTranslations("customLesson");

  const { favoriteIds, toggleFavorite } = useFavorites();
  const [category, setCategory] = useState<
    LessonCategory | "all" | "custom" | "favorites"
  >("all");
  const [levelFilter, setLevelFilter] = useState<CefrLevel | "all">("all");
  const [durationFilter, setDurationFilter] = useState<DurationBucket>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<LessonCategory, number>();
    for (const c of LESSON_CATEGORIES) counts.set(c, 0);
    for (const l of lessons) {
      counts.set(l.category, (counts.get(l.category) ?? 0) + 1);
    }
    return counts;
  }, [lessons]);

  const customCount = useMemo(
    () => lessons.filter((l) => l.isCustom).length,
    [lessons]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((l) => {
      if (category === "custom" && !l.isCustom) return false;
      if (category === "favorites" && !favoriteIds.has(l.id)) return false;
      if (
        category !== "all" &&
        category !== "custom" &&
        category !== "favorites" &&
        l.category !== category
      ) {
        return false;
      }
      if (levelFilter !== "all" && l.level !== levelFilter) return false;
      if (!matchesDurationBucket(l.durationSec, durationFilter)) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.channel.toLowerCase().includes(q) ||
        l.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [lessons, category, levelFilter, durationFilter, favoriteIds, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={tPicker("title")}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={tPicker("close")}
        className="animate-kt-fade fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div className="animate-kt-modal relative z-10 flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-border-strong bg-surface shadow-2xl sm:max-h-[85vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-base font-bold text-primary">
            {tPicker("title")}
          </h2>
          <div className="flex items-center gap-2">
            {onOpenImport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImport();
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tCustom("addButton")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={tPicker("close")}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-subtle hover:text-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Search & Category Tabs */}
        <div className="space-y-3 border-b border-border bg-page/70 px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tLib("searchPlaceholder")}
              className="w-full rounded-xl border border-border bg-surface py-2 pe-3 ps-9 text-base text-primary placeholder:text-muted focus:border-accent focus:outline-none sm:text-xs"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={cn(
                "min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                category === "all"
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-surface text-secondary hover:text-primary"
              )}
            >
              {tLib("tabAll")} ({lessons.length})
            </button>
            <button
              type="button"
              onClick={() => setCategory("custom")}
              className={cn(
                "min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                category === "custom"
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-surface text-secondary hover:text-primary"
              )}
            >
              {tCustom("myVideosTab")} ({customCount})
            </button>
            <button
              type="button"
              onClick={() => setCategory("favorites")}
              className={cn(
                "inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                category === "favorites"
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-surface text-secondary hover:text-primary"
              )}
            >
              <Star className="h-3.5 w-3.5" />
              <span>
                {tLib("tabFavorites")} ({favoriteIds.size})
              </span>
            </button>
            {LESSON_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                  category === cat
                    ? "bg-accent text-accent-foreground"
                    : "border border-border bg-surface text-secondary hover:text-primary"
                )}
              >
                {tCat(cat)} ({categoryCounts.get(cat) ?? 0})
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setLevelFilter("all")}
              className={cn(
                "min-h-[32px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                levelFilter === "all"
                  ? "bg-accent-soft text-accent"
                  : "border border-border bg-surface text-secondary hover:text-primary"
              )}
            >
              {tLib("levelAll")}
            </button>
            {CEFR_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={cn(
                  "min-h-[32px] shrink-0 rounded-lg px-2.5 py-1 font-en text-[11px] font-extrabold transition-colors",
                  levelFilter === lvl
                    ? "bg-accent-soft text-accent"
                    : "border border-border bg-surface text-secondary hover:text-primary"
                )}
              >
                {lvl}
              </button>
            ))}
            <select
              value={durationFilter}
              onChange={(e) =>
                setDurationFilter(e.target.value as DurationBucket)
              }
              aria-label={tLib("durationAll")}
              className="min-h-[32px] shrink-0 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-primary focus:border-accent focus:outline-none"
            >
              <option value="all">{tLib("durationAll")}</option>
              <option value="short">{tLib("durationShort")}</option>
              <option value="medium">{tLib("durationMedium")}</option>
              <option value="standard">{tLib("durationStandard")}</option>
              <option value="long">{tLib("durationLong")}</option>
            </select>
          </div>
        </div>

        {/* Lessons List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted">
              {tLib("emptySearch")}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filtered.map((lesson) => {
                const isSelected = lesson.id === activeLessonId;
                const isFav = favoriteIds.has(lesson.id);

                return (
                  <div
                    key={lesson.id}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border p-3 transition-all",
                      isSelected
                        ? "border-accent bg-accent-soft/50"
                        : "border-border bg-page hover:border-border-strong"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLesson(lesson.id);
                        onClose();
                      }}
                      className="group flex min-w-0 flex-1 items-center gap-3 text-start"
                    >
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl sm:h-16 sm:w-28">
                        <LessonThumbnail
                          youtubeId={lesson.youtubeId}
                          sourceType={lesson.sourceType}
                          title={lesson.title}
                          category={lesson.category}
                          className="h-full w-full"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Play className="h-5 w-5 fill-current" />
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <LevelBadge level={lesson.level} size="sm" showLabel />
                          <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                            {tCat(lesson.category)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-muted ltr-isolate">
                            <Clock className="h-2.5 w-2.5" />
                            {formatDuration(lesson.durationSec)}
                          </span>
                        </div>
                        <p className="truncate font-en text-xs font-bold text-primary ltr-isolate text-start">
                          {lesson.title}
                        </p>
                        <p className="truncate font-en text-[11px] text-muted ltr-isolate text-start">
                          {lesson.channel} •{" "}
                          {tLib("segmentsCount", {
                            count: lesson.segmentCount,
                          })}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(lesson.id)}
                      className={cn(
                        "shrink-0 rounded-lg p-1.5 transition-colors",
                        isFav ? "text-amber-500" : "text-muted hover:text-primary"
                      )}
                    >
                      <Star
                        className={cn("h-4 w-4", isFav && "fill-current")}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
