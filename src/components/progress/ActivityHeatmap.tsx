"use client";

import { Flame, Target, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { ActivityStats } from "@/core/progress/activity";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

interface ActivityHeatmapProps {
  stats: ActivityStats;
  dailyGoal: number;
}

const LEVEL_CLASSES = [
  "bg-subtle",
  "bg-accent/25",
  "bg-accent/50",
  "bg-accent/75",
  "bg-accent",
] as const;

export function ActivityHeatmap({ stats, dailyGoal }: ActivityHeatmapProps) {
  const t = useTranslations("activity");
  const locale = useLocale() as AppLocale;

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
        dateStyle: "medium",
      }),
    [locale]
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US"),
    [locale]
  );

  const weekdayLabels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
      weekday: "short",
    });
    // 2026-01-05 is a Monday.
    return Array.from({ length: 7 }, (_, i) =>
      fmt.format(new Date(2026, 0, 5 + i))
    );
  }, [locale]);

  const n = (v: number) => numberFormatter.format(v);

  return (
    <section className="space-y-4 rounded-3xl border border-border bg-surface p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-page p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Flame className="h-4 w-4 text-orange-500" />
            <span>{t("currentStreak")}</span>
          </div>
          <div className="mt-1.5 text-2xl font-bold text-primary">
            {t("days", { count: stats.currentStreak })}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-page p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>{t("longestStreak")}</span>
          </div>
          <div className="mt-1.5 text-2xl font-bold text-primary">
            {t("days", { count: stats.longestStreak })}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-page p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted">
            <span className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              <span>{t("todayGoal")}</span>
            </span>
            <span className="font-mono text-primary">
              {n(Math.min(stats.todaySegments, dailyGoal))} / {n(dailyGoal)}
            </span>
          </div>
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-subtle"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.todayGoalPct}
          >
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${stats.todayGoalPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted">
            {stats.todayGoalPct >= 100 ? t("goalReached") : t("goalHint")}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-primary">{t("title")}</h2>
          <span className="text-[11px] text-muted">
            {t("activeDays", { count: stats.totalActiveDays })}
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max gap-2" dir="ltr">
            <div className="flex flex-col gap-1 pt-0.5 text-[10px] text-muted">
              {weekdayLabels.map((label, i) => (
                <span key={label} className={cn("h-3.5 leading-[14px]", i % 2 === 1 && "opacity-0")}>
                  {label}
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              {stats.weeks.map((week) => (
                <div key={week[0].dateKey} className="flex flex-col gap-1">
                  {week.map((day) => (
                    <span
                      key={day.dateKey}
                      tabIndex={day.isFuture ? -1 : 0}
                      title={
                        day.isFuture
                          ? undefined
                          : t("tooltip", {
                              date: dateFormatter.format(day.timestamp),
                              segments: day.segments,
                              sessions: day.sessions,
                            })
                      }
                      aria-label={
                        day.isFuture
                          ? undefined
                          : t("tooltip", {
                              date: dateFormatter.format(day.timestamp),
                              segments: day.segments,
                              sessions: day.sessions,
                            })
                      }
                      className={cn(
                        "h-3.5 w-3.5 rounded-[4px] transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:outline-2 focus-visible:outline-accent",
                        day.isFuture
                          ? "opacity-0"
                          : LEVEL_CLASSES[day.level],
                        day.isToday && "ring-1 ring-accent ring-offset-1 ring-offset-surface"
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 text-[10px] text-muted" dir="ltr">
          <span>{t("less")}</span>
          {LEVEL_CLASSES.map((cls) => (
            <span key={cls} className={cn("h-3 w-3 rounded-[3px]", cls)} />
          ))}
          <span>{t("more")}</span>
        </div>
      </div>
    </section>
  );
}
