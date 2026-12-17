"use client";

import { liveQuery } from "dexie";
import {
  BookMarked,
  CheckCircle2,
  Layers,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
  Volume2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { speakEnglish } from "@/core/audio/speechEngine";
import {
  lookupEnglishWord,
  normalizeLookupWord,
} from "@/core/dictionary/lookup";
import {
  isDueForReview,
  isMastered,
  type ReviewGrade,
} from "@/core/srs/sm2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { getDb, type VocabRecord } from "@/store/db";
import { usePreferencesStore } from "@/store/preferences";
import {
  removeVocabWord,
  reviewVocabWord,
  saveVocabWord,
} from "@/store/vocab";

type Filter = "due" | "all" | "mastered";

interface VocabSnapshot {
  words: VocabRecord[];
  nowMs: number;
  loaded: boolean;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedSentence({
  sentence,
  word,
}: {
  sentence: string;
  word: string;
}) {
  if (!sentence) return null;
  const parts = sentence.split(new RegExp(`(${escapeRegExp(word)})`, "i"));
  return (
    <p
      dir="ltr"
      className="ltr-isolate text-start font-en text-sm leading-relaxed text-secondary"
    >
      {parts.map((part, i) =>
        part.toLowerCase() === word.toLowerCase() ? (
          <mark
            key={i}
            className="rounded bg-accent-soft px-0.5 font-semibold text-accent"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </p>
  );
}

function practiceHref(word: VocabRecord): string {
  return `/?lesson=${encodeURIComponent(word.lessonId)}&segment=${word.segmentIndex + 1}`;
}

export function VocabVault() {
  const t = useTranslations("vocab");
  const ttsVoiceURI = usePreferencesStore((s) => s.ttsVoiceURI);

  const [snapshot, setSnapshot] = useState<VocabSnapshot>({
    words: [],
    nowMs: 0,
    loaded: false,
  });
  const [filter, setFilter] = useState<Filter>("due");
  const [query, setQuery] = useState("");
  const [reviewQueue, setReviewQueue] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [newWord, setNewWord] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const db = getDb();
    if (!db) return;
    const sub = liveQuery(() => db.vocab.toArray()).subscribe({
      next: (rows) =>
        setSnapshot({ words: rows, nowMs: Date.now(), loaded: true }),
      error: () => setSnapshot((s) => ({ ...s, loaded: true })),
    });
    return () => sub.unsubscribe();
  }, []);

  const { words, nowMs, loaded } = snapshot;

  const dueWords = useMemo(
    () => words.filter((w) => isDueForReview(w, nowMs)),
    [words, nowMs]
  );

  const visibleWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words
      .filter((w) => {
        if (filter === "due" && !isDueForReview(w, nowMs)) return false;
        if (filter === "mastered" && !isMastered(w)) return false;
        if (!q) return true;
        return (
          w.word.includes(q) ||
          w.definition.toLowerCase().includes(q) ||
          w.noteFa.includes(query.trim())
        );
      })
      .sort((a, b) =>
        filter === "all" ? b.addedAt - a.addedAt : a.dueAt - b.dueAt
      );
  }, [words, filter, query, nowMs]);

  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const currentId = reviewQueue?.[0];
  const current = currentId ? byId.get(currentId) : undefined;

  const startReview = () => {
    const ids = dueWords.map((w) => w.id);
    if (ids.length === 0) return;
    setReviewQueue(ids);
    setRevealed(false);
    setReviewedCount(0);
  };

  const handleGrade = async (grade: ReviewGrade) => {
    if (!current) return;
    await reviewVocabWord(current.id, grade);
    setReviewedCount((n) => n + 1);
    setRevealed(false);
    setReviewQueue((q) => {
      if (!q) return q;
      const rest = q.slice(1);
      // "Again" cards come back at the end of this session.
      return grade === "again" ? [...rest, q[0]] : rest;
    });
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const word = normalizeLookupWord(newWord);
    if (!word) return;
    setAdding(true);
    try {
      const res = await lookupEnglishWord(word);
      const meaning = res.meanings[0];
      await saveVocabWord({
        word,
        phonetic: res.phonetic,
        partOfSpeech: meaning?.partOfSpeech,
        definition: meaning?.definitions[0],
      });
      setNewWord("");
    } finally {
      setAdding(false);
    }
  };

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "due", label: t("filterDue"), count: dueWords.length },
    { id: "all", label: t("filterAll"), count: words.length },
    {
      id: "mastered",
      label: t("filterMastered"),
      count: words.filter((w) => isMastered(w)).length,
    },
  ];

  const gradeButtons: { grade: ReviewGrade; label: string; cls: string }[] = [
    {
      grade: "again",
      label: t("again"),
      cls: "border-red-500/40 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400",
    },
    {
      grade: "hard",
      label: t("hard"),
      cls: "border-amber-500/40 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400",
    },
    {
      grade: "good",
      label: t("good"),
      cls: "border-[var(--typing-correct)]/40 bg-[var(--typing-correct)]/10 text-[var(--typing-correct)] hover:bg-[var(--typing-correct)]/20",
    },
    {
      grade: "easy",
      label: t("easy"),
      cls: "border-accent/40 bg-accent-soft text-accent hover:bg-accent hover:text-accent-foreground",
    },
  ];

  const speak = (word: string) => speakEnglish(word, { voiceURI: ttsVoiceURI });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-primary">
          <BookMarked className="h-6 w-6 text-accent" />
          <span>{t("title")}</span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-secondary">
          {t("subtitle")}
        </p>
      </div>

      {/* Review session */}
      {reviewQueue !== null && (
        <section className="animate-kt-modal space-y-4 rounded-3xl border border-accent/30 bg-accent-soft/40 p-4 sm:p-6">
          {current ? (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>
                  {t("remaining", { count: reviewQueue.length })}
                </span>
                <button
                  type="button"
                  onClick={() => setReviewQueue(null)}
                  className="rounded-lg px-2 py-1 hover:bg-subtle hover:text-primary"
                >
                  {t("endSession")}
                </button>
              </div>

              <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-center">
                <div className="flex items-center justify-center gap-2">
                  <h2
                    dir="ltr"
                    className="ltr-isolate font-en text-3xl font-bold text-primary"
                  >
                    {current.word}
                  </h2>
                  <button
                    type="button"
                    onClick={() => speak(current.word)}
                    aria-label={t("pronounce")}
                    className="rounded-xl p-2 text-accent hover:bg-accent-soft"
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
                <div className="mx-auto max-w-xl text-start">
                  <HighlightedSentence
                    sentence={current.contextSentence}
                    word={current.word}
                  />
                </div>

                {revealed ? (
                  <div className="mx-auto max-w-xl space-y-2 border-t border-border pt-3 text-start">
                    {current.phonetic && (
                      <p
                        dir="ltr"
                        className="ltr-isolate font-mono text-xs text-muted"
                      >
                        {current.phonetic}
                        {current.partOfSpeech && ` · ${current.partOfSpeech}`}
                      </p>
                    )}
                    {current.definition && (
                      <p
                        dir="ltr"
                        className="ltr-isolate font-en text-sm leading-relaxed text-primary"
                      >
                        {current.definition}
                      </p>
                    )}
                    {current.noteFa && (
                      <p
                        dir="rtl"
                        className="font-fa text-right text-sm text-secondary"
                      >
                        {current.noteFa}
                      </p>
                    )}
                    {current.lessonId && (
                      <Link
                        href={practiceHref(current)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{t("openInLesson")}</span>
                      </Link>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="mt-2 inline-flex min-h-[40px] items-center rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                  >
                    {t("showAnswer")}
                  </button>
                )}
              </div>

              {revealed && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {gradeButtons.map(({ grade, label, cls }) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => void handleGrade(grade)}
                      className={cn(
                        "min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
                        cls
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3 py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--typing-correct)]" />
              <p className="text-base font-bold text-primary">
                {t("sessionDone", { count: reviewedCount })}
              </p>
              <button
                type="button"
                onClick={() => setReviewQueue(null)}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-primary hover:bg-subtle"
              >
                {t("backToList")}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Toolbar */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1"
          >
            {filters.map(({ id, label, count }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  filter === id
                    ? "bg-accent text-accent-foreground"
                    : "text-secondary hover:text-primary"
                )}
              >
                <span>{label}</span>
                <span className="font-mono text-[11px] opacity-80">{count}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startReview}
            disabled={dueWords.length === 0}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Layers className="h-4 w-4" />
            <span>{t("startReview", { count: dueWords.length })}</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-xl border border-border bg-surface py-2.5 pe-3 ps-9 text-sm text-primary focus:border-accent focus:outline-none"
            />
          </label>
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder={t("addPlaceholder")}
              className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 font-en text-sm text-primary focus:border-accent focus:outline-none sm:w-48"
            />
            <button
              type="submit"
              disabled={adding || !normalizeLookupWord(newWord)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{t("add")}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Word list */}
      {!loaded ? null : visibleWords.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border-strong bg-surface p-8 text-center">
          <p className="text-sm leading-relaxed text-secondary">
            {words.length === 0 ? t("emptyAll") : t("emptyFilter")}
          </p>
          {words.length === 0 && (
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground"
            >
              {t("startPractice")}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleWords.map((w) => {
            const due = isDueForReview(w, nowMs);
            return (
              <article
                key={w.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      dir="ltr"
                      className="ltr-isolate truncate font-en text-lg font-bold text-primary"
                    >
                      {w.word}
                    </h3>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => speak(w.word)}
                        aria-label={t("pronounce")}
                        className="rounded-lg p-1.5 text-accent hover:bg-accent-soft"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeVocabWord(w.word)}
                        aria-label={t("remove")}
                        className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {w.definition && (
                    <p
                      dir="ltr"
                      className="ltr-isolate line-clamp-3 text-start font-en text-xs leading-relaxed text-secondary"
                    >
                      {w.definition}
                    </p>
                  )}
                  {w.noteFa && (
                    <p
                      dir="rtl"
                      className="font-fa text-right text-xs text-primary"
                    >
                      {w.noteFa}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px]">
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-semibold",
                      isMastered(w)
                        ? "bg-[var(--typing-correct)]/15 text-[var(--typing-correct)]"
                        : due
                          ? "bg-accent-soft text-accent"
                          : "bg-subtle text-muted"
                    )}
                  >
                    {isMastered(w)
                      ? t("statusMastered")
                      : due
                        ? t("statusDue")
                        : t("statusLearning")}
                  </span>
                  {w.lessonId && (
                    <Link
                      href={practiceHref(w)}
                      className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>{t("openInLesson")}</span>
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
