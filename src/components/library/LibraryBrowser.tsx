"use client";

import {
  Clock,
  FolderKanban,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ImportLessonModal } from "@/components/custom/ImportLessonModal";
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
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { deleteCustomLesson } from "@/store/customLessons";
import { useCustomLessons } from "@/store/useCustomLessons";
import { useFavorites } from "@/store/useFavorites";

interface LibraryBrowserProps {
  lessons: LessonSummary[];
}

const PAGE_SIZE = 18;
const GROUPED_PREVIEW_LIMIT = 6;

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function LessonCard({
  lesson,
  isFav,
  categoryLabel,
  segmentsLabel,
  startLabel,
  favAddLabel,
  favRemoveLabel,
  customBadgeLabel,
  deleteLabel,
  onToggleFavorite,
  onDeleteCustom,
}: {
  lesson: LessonSummary;
  isFav: boolean;
  categoryLabel: string;
  segmentsLabel: string;
  startLabel: string;
  favAddLabel: string;
  favRemoveLabel: string;
  customBadgeLabel?: string;
  deleteLabel?: string;
  onToggleFavorite: (id: string) => void;
  onDeleteCustom?: (id: string) => void;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-video w-full overflow-hidden">
        <LessonThumbnail
          youtubeId={lesson.youtubeId}
          sourceType={lesson.sourceType}
          title={lesson.title}
          category={lesson.category}
          className="h-full w-full"
        />
        <LevelBadge
          level={lesson.level}
          size="md"
          showLabel
          className="absolute start-3 top-3 shadow-lg"
        />
        <span className="absolute end-3 top-3 rounded-lg bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
          {categoryLabel}
        </span>
        {lesson.isCustom && customBadgeLabel && (
          <span className="absolute bottom-3 start-3 rounded-lg bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-foreground shadow-sm">
            {customBadgeLabel}
          </span>
        )}
        <span className="absolute bottom-3 end-3 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2 py-0.5 font-mono text-xs text-white backdrop-blur-sm ltr-isolate">
          <Clock className="h-3 w-3" />
          {formatDuration(lesson.durationSec)}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-4">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-en text-sm font-bold leading-snug text-primary ltr-isolate text-start">
              {lesson.title}
            </h3>
            <div className="flex shrink-0 items-center gap-0.5">
              {lesson.isCustom && onDeleteCustom && (
                <button
                  type="button"
                  onClick={() => onDeleteCustom(lesson.id)}
                  aria-label={deleteLabel}
                  title={deleteLabel}
                  className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleFavorite(lesson.id)}
                aria-label={isFav ? favRemoveLabel : favAddLabel}
                className={cn(
                  "shrink-0 rounded-lg p-1.5 transition-colors",
                  isFav
                    ? "text-amber-500"
                    : "text-muted hover:bg-subtle hover:text-primary"
                )}
              >
                <Star className={cn("h-4 w-4", isFav && "fill-current")} />
              </button>
            </div>
          </div>
          <p className="font-en text-xs text-muted ltr-isolate text-start">
            {lesson.channel} • {segmentsLabel}
          </p>
          <div className="flex flex-wrap gap-1 pt-1 ltr-isolate">
            {lesson.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-subtle px-2 py-0.5 font-en text-[11px] text-secondary"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        <Link
          href={`/?lesson=${lesson.id}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{startLabel}</span>
        </Link>
      </div>
    </article>
  );
}

export function LibraryBrowser({ lessons }: LibraryBrowserProps) {
  const t = useTranslations("library");
  const tHome = useTranslations("home");
  const tCat = useTranslations("categories");
  const tCustom = useTranslations("customLesson");
  const router = useRouter();

  const { customSummaries } = useCustomLessons();
  const allLessons = useMemo(
    () => [...customSummaries, ...lessons],
    [customSummaries, lessons]
  );

  const { favoriteIds, toggleFavorite } = useFavorites();
  const [importOpen, setImportOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "custom" | "favorites">("all");
  const [categoryFilter, setCategoryFilter] = useState<LessonCategory | "all">(
    "all"
  );
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<CefrLevel | "all">("all");
  const [durationFilter, setDurationFilter] = useState<DurationBucket>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filterScopeKey = `${tab}:${categoryFilter}:${levelFilter}:${durationFilter}:${search.trim()}`;
  const [paginationScope, setPaginationScope] = useState({
    key: filterScopeKey,
    count: PAGE_SIZE,
  });
  const effectiveVisibleCount =
    paginationScope.key === filterScopeKey ? paginationScope.count : visibleCount;

  const levelCounts = useMemo(() => {
    const map = new Map<CefrLevel, number>();
    for (const lvl of CEFR_LEVELS) map.set(lvl, 0);
    for (const l of allLessons) {
      map.set(l.level, (map.get(l.level) ?? 0) + 1);
    }
    return map;
  }, [allLessons]);

  const availableLevels = useMemo(
    () => CEFR_LEVELS.filter((lvl) => (levelCounts.get(lvl) ?? 0) > 0),
    [levelCounts]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<LessonCategory, number>();
    for (const c of LESSON_CATEGORIES) map.set(c, 0);
    for (const l of allLessons) {
      map.set(l.category, (map.get(l.category) ?? 0) + 1);
    }
    return map;
  }, [allLessons]);

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLessons.filter((lesson) => {
      if (tab === "custom" && !lesson.isCustom) return false;
      if (tab === "favorites" && !favoriteIds.has(lesson.id)) return false;
      if (categoryFilter !== "all" && lesson.category !== categoryFilter) {
        return false;
      }
      if (levelFilter !== "all" && lesson.level !== levelFilter) return false;
      if (!matchesDurationBucket(lesson.durationSec, durationFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.channel.toLowerCase().includes(q) ||
        lesson.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [allLessons, tab, categoryFilter, favoriteIds, levelFilter, durationFilter, search]);

  const groupedByCategory = useMemo(() => {
    return LESSON_CATEGORIES.map((cat) => ({
      category: cat,
      items: filteredLessons.filter((l) => l.category === cat),
    })).filter((g) => g.items.length > 0);
  }, [filteredLessons]);

  const showGrouped =
    categoryFilter === "all" &&
    levelFilter === "all" &&
    durationFilter === "all" &&
    tab === "all" &&
    search.trim() === "";

  return (
    <>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-primary">{t("title")}</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-secondary">
              {t("subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>{tCustom("addButton")}</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
          {/* Row 1: Primary Tabs & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setTab("all")}
                className={cn(
                  "min-h-[36px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                  tab === "all"
                    ? "bg-accent text-accent-foreground"
                    : "bg-page text-secondary hover:text-primary"
                )}
              >
                {t("tabAll")} ({allLessons.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("custom")}
                className={cn(
                  "min-h-[36px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                  tab === "custom"
                    ? "bg-accent text-accent-foreground"
                    : "bg-page text-secondary hover:text-primary"
                )}
              >
                {tCustom("myVideosTab")} ({customSummaries.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("favorites")}
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                  tab === "favorites"
                    ? "bg-accent text-accent-foreground"
                    : "bg-page text-secondary hover:text-primary"
                )}
              >
                <Star className="h-3.5 w-3.5" />
                <span>
                  {t("tabFavorites")} ({favoriteIds.size})
                </span>
              </button>
            </div>

            <div className="relative w-full sm:w-72 sm:shrink-0">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-xl border border-border bg-page py-2 pe-3 ps-9 text-base text-primary placeholder:text-muted focus:border-accent focus:outline-none sm:text-xs"
              />
            </div>
          </div>

          {/* Row 2: CEFR Levels & Duration */}
          <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => {
                  setLevelFilter("all");
                  setVisibleCount(PAGE_SIZE);
                }}
                className={cn(
                  "min-h-[36px] shrink-0 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors",
                  levelFilter === "all"
                    ? "bg-accent-soft text-accent"
                    : "bg-page text-secondary hover:text-primary"
                )}
              >
                {t("levelAll")}
              </button>
              {availableLevels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevelFilter(lvl);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={cn(
                    "min-h-[36px] shrink-0 rounded-xl px-2.5 py-2 font-en text-xs font-extrabold transition-colors",
                    levelFilter === lvl
                      ? "bg-accent-soft text-accent"
                      : "bg-page text-secondary hover:text-primary"
                  )}
                >
                  {lvl} ({levelCounts.get(lvl) ?? 0})
                </button>
              ))}
            </div>

            <select
              value={durationFilter}
              onChange={(e) => {
                setDurationFilter(e.target.value as DurationBucket);
                setVisibleCount(PAGE_SIZE);
              }}
              aria-label={t("durationAll")}
              className="min-h-[36px] self-start rounded-xl border border-border bg-page px-2.5 py-1.5 text-xs font-semibold text-primary focus:border-accent focus:outline-none sm:self-auto sm:shrink-0"
            >
              <option value="all">{t("durationAll")}</option>
              <option value="short">{t("durationShort")}</option>
              <option value="medium">{t("durationMedium")}</option>
              <option value="standard">{t("durationStandard")}</option>
              <option value="long">{t("durationLong")}</option>
            </select>
          </div>

        {/* Category Pills */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-border pt-3 pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter("all");
              setVisibleCount(PAGE_SIZE);
            }}
            className={cn(
              "min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
              categoryFilter === "all"
                ? "bg-accent-soft text-accent"
                : "bg-page text-secondary hover:text-primary"
            )}
          >
            {t("allCategories")}
          </button>
          {LESSON_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategoryFilter(cat);
                setVisibleCount(PAGE_SIZE);
              }}
              className={cn(
                "min-h-[36px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                categoryFilter === cat
                  ? "bg-accent-soft text-accent"
                  : "bg-page text-secondary hover:text-primary"
              )}
            >
              {tCat(cat)} ({categoryCounts.get(cat) ?? 0})
            </button>
          ))}
        </div>
      </div>

      {/* Lessons View */}
      {filteredLessons.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center text-sm text-muted">
          {tab === "favorites" && favoriteIds.size === 0
            ? t("emptyFavorites")
            : t("emptySearch")}
        </div>
      ) : showGrouped ? (
        <div className="space-y-8">
          {groupedByCategory.map(({ category, items }) => (
            <section key={category} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-2 text-base font-bold text-primary">
                  <FolderKanban className="h-4 w-4 text-accent" />
                  <span>{tCat(category)}</span>
                  <span className="rounded-full bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-muted">
                    {items.length}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => setCategoryFilter(category)}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {t("filterCategory")}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.slice(0, GROUPED_PREVIEW_LIMIT).map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    isFav={favoriteIds.has(lesson.id)}
                    categoryLabel={tCat(lesson.category)}
                    segmentsLabel={t("segmentsCount", {
                      count: lesson.segmentCount,
                    })}
                    startLabel={t("startPractice")}
                    favAddLabel={tHome("favoriteAdd")}
                    favRemoveLabel={tHome("favoriteRemove")}
                    customBadgeLabel={
                      lesson.sourceType === "local"
                        ? tCustom("localBadge")
                        : tCustom("youtubeCustomBadge")
                    }
                    deleteLabel={tCustom("deleteLesson")}
                    onToggleFavorite={toggleFavorite}
                    onDeleteCustom={(id) => void deleteCustomLesson(id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {t("showingCount", {
                shown: Math.min(effectiveVisibleCount, filteredLessons.length),
                total: filteredLessons.length,
              })}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredLessons.slice(0, effectiveVisibleCount).map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                isFav={favoriteIds.has(lesson.id)}
                categoryLabel={tCat(lesson.category)}
                segmentsLabel={t("segmentsCount", {
                  count: lesson.segmentCount,
                })}
                startLabel={t("startPractice")}
                favAddLabel={tHome("favoriteAdd")}
                favRemoveLabel={tHome("favoriteRemove")}
                customBadgeLabel={
                  lesson.sourceType === "local"
                    ? tCustom("localBadge")
                    : tCustom("youtubeCustomBadge")
                }
                deleteLabel={tCustom("deleteLesson")}
                onToggleFavorite={toggleFavorite}
                onDeleteCustom={(id) => void deleteCustomLesson(id)}
              />
            ))}
          </div>
          {effectiveVisibleCount < filteredLessons.length && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const next = effectiveVisibleCount + PAGE_SIZE;
                  setVisibleCount(next);
                  setPaginationScope({ key: filterScopeKey, count: next });
                }}
                className="min-h-[40px] rounded-xl border border-border-strong bg-surface px-5 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
              >
                {t("loadMore", {
                  remaining: filteredLessons.length - effectiveVisibleCount,
                })}
              </button>
            </div>
          )}
        </div>
      )}
      </div>

      <ImportLessonModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onCreated={(lessonId) => router.push(`/?lesson=${lessonId}`)}
      />
    </>
  );
}
