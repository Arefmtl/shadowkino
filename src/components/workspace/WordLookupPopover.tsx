"use client";

import { liveQuery } from "dexie";
import { BookmarkCheck, BookmarkPlus, Loader2, Sparkles, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  lookupEnglishWord,
  normalizeLookupWord,
  type WordLookupResult,
} from "@/core/dictionary/lookup";
import { speakEnglish } from "@/core/audio/speechEngine";
import { getDb } from "@/store/db";
import { usePreferencesStore } from "@/store/preferences";
import { removeVocabWord, saveVocabWord } from "@/store/vocab";

export interface WordLookupTarget {
  word: string;
  contextSentence: string;
  lessonId: string;
  lessonTitle: string;
  segmentIndex: number;
}

interface WordLookupPopoverProps {
  target: WordLookupTarget | null;
  onClose: () => void;
  onAskAi?: () => void;
}

export function WordLookupPopover({
  target,
  onClose,
  onAskAi,
}: WordLookupPopoverProps) {
  if (!target) return null;
  return (
    <LookupDialog
      key={`${target.lessonId}:${target.segmentIndex}:${target.word}`}
      target={target}
      onClose={onClose}
      onAskAi={onAskAi}
    />
  );
}

function LookupDialog({
  target,
  onClose,
  onAskAi,
}: {
  target: WordLookupTarget;
  onClose: () => void;
  onAskAi?: () => void;
}) {
  const t = useTranslations("lookup");
  const ttsVoiceURI = usePreferencesStore((s) => s.ttsVoiceURI);
  const wordId = normalizeLookupWord(target.word);

  const [fetched, setFetched] = useState<WordLookupResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    lookupEnglishWord(wordId, controller.signal).then((res) => {
      if (!controller.signal.aborted) setFetched(res);
    });
    return () => controller.abort();
  }, [wordId]);

  useEffect(() => {
    const db = getDb();
    if (!db || !wordId) return;
    const sub = liveQuery(() => db.vocab.get(wordId)).subscribe({
      next: (row) => setSaved(Boolean(row)),
    });
    return () => sub.unsubscribe();
  }, [wordId]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const loading = fetched === null;
  const result = fetched;
  const firstMeaning = result?.meanings[0];

  const handleSpeak = () => {
    if (result?.audioUrl) {
      const audio = new Audio(result.audioUrl);
      audio.play().catch(() => speakEnglish(wordId, { voiceURI: ttsVoiceURI }));
      return;
    }
    speakEnglish(wordId, { voiceURI: ttsVoiceURI });
  };

  const handleToggleSave = async () => {
    if (saved) {
      await removeVocabWord(wordId);
      return;
    }
    await saveVocabWord({
      word: wordId,
      phonetic: result?.phonetic,
      partOfSpeech: firstMeaning?.partOfSpeech,
      definition: firstMeaning?.definitions[0],
      noteFa: note.trim() || undefined,
      contextSentence: target.contextSentence,
      lessonId: target.lessonId,
      lessonTitle: target.lessonTitle,
      segmentIndex: target.segmentIndex,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("title")}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t("close")}
        className="animate-kt-fade fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <div className="animate-kt-modal relative z-10 flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-border-strong bg-surface shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5">
          <div className="min-w-0 space-y-0.5">
            <h2
              dir="ltr"
              className="ltr-isolate truncate text-start font-en text-xl font-bold text-primary"
            >
              {wordId}
            </h2>
            {result?.phonetic && (
              <p
                dir="ltr"
                className="ltr-isolate text-start font-mono text-xs text-muted"
              >
                {result.phonetic}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleSpeak}
              aria-label={t("pronounce")}
              title={t("pronounce")}
              className="rounded-xl p-2 text-accent transition-colors hover:bg-accent-soft"
            >
              <Volume2 className="h-4.5 w-4.5" />
            </button>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={t("close")}
              className="rounded-xl p-2 text-muted transition-colors hover:bg-subtle hover:text-primary"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div className="min-h-[96px] flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t("loading")}</span>
            </div>
          ) : result?.found ? (
            result.meanings.map((m, i) => (
              <div key={`${m.partOfSpeech}-${i}`} className="space-y-1">
                {m.partOfSpeech && (
                  <span
                    dir="ltr"
                    className="inline-block rounded-md bg-accent-soft px-1.5 py-0.5 font-en text-[11px] font-semibold italic text-accent"
                  >
                    {m.partOfSpeech}
                  </span>
                )}
                <ul
                  dir="ltr"
                  className="ltr-isolate list-disc space-y-1 ps-4 text-start font-en text-sm leading-relaxed text-primary"
                >
                  {m.definitions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                {m.example && (
                  <p
                    dir="ltr"
                    className="ltr-isolate text-start font-en text-xs italic text-muted"
                  >
                    “{m.example}”
                  </p>
                )}
              </div>
            ))
          ) : (
            <p className="text-xs leading-relaxed text-muted">{t("notFound")}</p>
          )}

          {target.contextSentence && (
            <div className="rounded-xl border border-border bg-page px-3 py-2">
              <p className="text-[11px] font-semibold text-muted">
                {t("context")}
              </p>
              <p
                dir="ltr"
                className="ltr-isolate mt-0.5 text-start font-en text-xs leading-relaxed text-secondary"
              >
                {target.contextSentence}
              </p>
            </div>
          )}

          {!saved && (
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-muted">
                {t("noteLabel")}
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("notePlaceholder")}
                className="w-full rounded-xl border border-border bg-page px-3 py-2 font-fa text-sm text-primary focus:border-accent focus:outline-none"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
          {onAskAi ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onAskAi();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-soft"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t("askAi")}</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => void handleToggleSave()}
            className={
              saved
                ? "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--typing-correct)]/40 bg-[var(--typing-correct)]/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--typing-correct)] transition-colors hover:bg-[var(--typing-correct)]/20"
                : "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
            }
          >
            {saved ? (
              <BookmarkCheck className="h-3.5 w-3.5" />
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5" />
            )}
            <span>{saved ? t("saved") : t("save")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
