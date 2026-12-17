"use client";

import { liveQuery } from "dexie";
import { Award, BarChart3, Clock, Flame, Play, Target } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { ActivityHeatmap } from "@/components/progress/ActivityHeatmap";
import { LessonThumbnail } from "@/components/ui/LessonThumbnail";
import { LevelBadge } from "@/components/ui/LevelBadge";
import { computeActivityStats } from "@/core/progress/activity";
import type { LessonSummary } from "@/core/types/lesson";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  type ActivityRecord,
  getDb,
  type LessonProgressRecord,
  type PracticeSessionRecord,
} from "@/store/db";
import { usePreferencesStore } from "@/store/preferences";
import { useCustomLessons } from "@/store/useCustomLessons";

interface ProgressDashboardProps {
  lessons: LessonSummary[];
}

const MASTERY_PAGE_SIZE = 9;

function formatTotalDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function ProgressDashboard({ lessons }: ProgressDashboardProps) {
  const t = useTranslations("progress");
  const tLib = useTranslations("library");
  const tModes = useTranslations("modes");
  const locale = useLocale() as AppLocale;

  const [visibleMasteryCount, setVisibleMasteryCount] =
    useState(MASTERY_PAGE_SIZE);
  const [progressRecords, setProgressRecords] = useState<
    LessonProgressRecord[]
  >([]);
  const [sessions, setSessions] = useState<PracticeSessionRecord[]>([]);
  const [activityData, setActivityData] = useState<{
    activity: ActivityRecord[];
    sessionTimes: { completedAt: number }[];
    nowMs: number;
  }>({ activity: [], sessionTimes: [], nowMs: 0 });
  const dailyGoalSegments = usePreferencesStore((s) => s.dailyGoalSegments);

  useEffect(() => {
    const db = getDb();
    if (!db) return;

    const subProgress = liveQuery(() => db.progress.toArray()).subscribe({
      next: (rows) => setProgressRecords(rows),
    });

    const subSessions = liveQuery(() =>
      db.sessions.orderBy("completedAt").reverse().limit(30).toArray()
    ).subscribe({
      next: (rows) => setSessions(rows),
    });

    return () => {
      subProgress.unsubscribe();
      subSessions.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const db = getDb();
    if (!db) return;
    const sub = liveQuery(async () => ({
      activity: await db.activity.toArray(),
      sessionTimes: (await db.sessions.toArray()).map((s) => ({
        completedAt: s.completedAt,
      })),
    })).subscribe({
      next: (data) => setActivityData({ ...data, nowMs: Date.now() }),
    });
    return () => sub.unsubscribe();
  }, []);

  const activityStats = useMemo(
    () =>
      activityData.nowMs > 0
        ? computeActivityStats(
            activityData.activity,
            activityData.sessionTimes,
            dailyGoalSegments,
            activityData.nowMs
          )
        : {
            currentStreak: 0,
            longestStreak: 0,
            todaySegments: 0,
            todayGoalPct: 0,
            totalActiveDays: 0,
            weeks: [],
          },
    [activityData, dailyGoalSegments]
  );

  const progressByLesson = useMemo(() => {
    const map = new Map<string, LessonProgressRecord>();
    for (const row of progressRecords) {
      map.set(row.lessonId, row);
    }
    return map;
  }, [progressRecords]);

  const { customSummaries } = useCustomLessons();
  const allLessons = useMemo(
    () => [...customSummaries, ...lessons],
    [customSummaries, lessons]
  );

  const lessonById = useMemo(() => {
    const map = new Map<string, LessonSummary>();
    for (const lesson of allLessons) {
      map.set(lesson.id, lesson);
    }
    return map;
  }, [allLessons]);

  const orderedLessons = useMemo(() => {
    return [...allLessons].sort((a, b) => {
      const aDone = progressByLesson.has(a.id) ? 1 : 0;
      const bDone = progressByLesson.has(b.id) ? 1 : 0;
      return bDone - aDone;
    });
  }, [allLessons, progressByLesson]);

  const summary = useMemo(() => {
    if (sessions.length === 0) {
      return {
        totalSessions: 0,
        avgWpm: 0,
        avgAccuracy: 0,
        totalSeconds: 0,
      };
    }

    const totalWpm = sessions.reduce((acc, s) => acc + s.wpm, 0);
    const totalAcc = sessions.reduce((acc, s) => acc + s.accuracy, 0);
    const totalSeconds = sessions.reduce((acc, s) => acc + s.durationSec, 0);

    return {
      totalSessions: sessions.length,
      avgWpm: Math.round(totalWpm / sessions.length),
      avgAccuracy: Math.round(totalAcc / sessions.length),
      totalSeconds,
    };
  }, [sessions]);

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [locale]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-primary">{t("title")}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-secondary">
          {t("subtitle")}
        </p>
      </div>

      {/* Streak, daily goal & activity heatmap */}
      <ActivityHeatmap stats={activityStats} dailyGoal={dailyGoalSegments} />

      {/* Summary Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Flame className="h-4 w-4 text-accent" />
            <span>{t("totalSessions")}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-primary">
            {summary.totalSessions}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <BarChart3 className="h-4 w-4 text-accent" />
            <span>{t("avgWpm")}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-accent">
            {summary.avgWpm}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Target className="h-4 w-4 text-[var(--typing-correct)]" />
            <span>{t("avgAccuracy")}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[var(--typing-correct)]">
            {summary.avgAccuracy}%
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Clock className="h-4 w-4 text-accent" />
            <span>{t("totalTime")}</span>
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-primary ltr-isolate">
            {formatTotalDuration(summary.totalSeconds)}
          </div>
        </div>
      </section>

      {/* Per-Lesson Mastery */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-primary">
            {t("lessonMastery")}
          </h2>
          <span className="text-xs text-muted">
            {tLib("showingCount", {
              shown: Math.min(visibleMasteryCount, orderedLessons.length),
              total: orderedLessons.length,
            })}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orderedLessons.slice(0, visibleMasteryCount).map((lesson) => {
            const prog = progressByLesson.get(lesson.id);
            const completedCount = prog?.completedSegments.length ?? 0;
            const totalCount = Math.max(1, lesson.segmentCount);
            const pct = Math.min(
              100,
              Math.round((completedCount / totalCount) * 100)
            );

            return (
              <div
                key={lesson.id}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <LessonThumbnail
                      youtubeId={lesson.youtubeId}
                      sourceType={lesson.sourceType}
                      title={lesson.title}
                      category={lesson.category}
                      className="h-14 w-24 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <LevelBadge level={lesson.level} size="md" showLabel />
                        <span className="font-mono text-xs font-semibold text-secondary">
                          {completedCount} / {totalCount}
                        </span>
                      </div>
                      <h3 className="line-clamp-2 font-en text-sm font-bold text-primary ltr-isolate text-start">
                        {lesson.title}
                      </h3>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full bg-accent transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <div className="space-x-2 rtl:space-x-reverse">
                    <span className="text-muted">
                      {t("bestWpm")}:{" "}
                      <strong className="font-mono text-primary">
                        {prog?.bestWpm ?? 0}
                      </strong>
                    </span>
                    <span className="text-muted">•</span>
                    <span className="text-muted">
                      {t("bestAccuracy")}:{" "}
                      <strong className="font-mono text-[var(--typing-correct)]">
                        {prog?.bestAccuracy ?? 0}%
                      </strong>
                    </span>
                  </div>

                  <Link
                    href={`/?lesson=${lesson.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>{t("practice")}</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
        {visibleMasteryCount < orderedLessons.length && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                setVisibleMasteryCount((prev) => prev + MASTERY_PAGE_SIZE)
              }
              className="min-h-[40px] rounded-xl border border-border-strong bg-surface px-5 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
            >
              {tLib("loadMore", {
                remaining: orderedLessons.length - visibleMasteryCount,
              })}
            </button>
          </div>
        )}
      </section>

      {/* Recent Sessions History */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-primary">
          {t("recentSessions")}
        </h2>

        {sessions.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center">
            <Award className="mx-auto h-8 w-8 text-muted" />
            <p className="text-sm text-muted">{t("emptyHistory")}</p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{t("startFirstSession")}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="divide-y divide-border">
              {sessions.map((session, idx) => {
                const lesson = lessonById.get(session.lessonId);
                return (
                  <div
                    key={session.id ?? idx}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {lesson && (
                        <LessonThumbnail
                          youtubeId={lesson.youtubeId}
                          sourceType={lesson.sourceType}
                          title={lesson.title}
                          category={lesson.category}
                          className="hidden h-10 w-16 shrink-0 rounded-lg sm:block"
                        />
                      )}
                      <span className="shrink-0 rounded-lg bg-accent-soft px-2.5 py-1 font-semibold text-accent">
                        {tModes(session.mode)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-en font-bold text-primary ltr-isolate text-start">
                          {lesson?.title ?? session.lessonId}
                        </p>
                        <p className="text-[11px] text-muted">
                          {dateFormatter.format(new Date(session.completedAt))}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-mono">
                      <span className="font-bold text-accent">
                        {session.wpm} WPM
                      </span>
                      <span className="font-bold text-[var(--typing-correct)]">
                        {session.accuracy}%
                      </span>
                      <span className="text-muted ltr-isolate">
                        {formatTotalDuration(session.durationSec)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
