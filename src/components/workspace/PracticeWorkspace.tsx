"use client";

import { liveQuery } from "dexie";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  ExternalLink,
  Flame,
  Focus,
  Eye,
  EyeOff,
  FolderOpen,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  PenLine,
  Play,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  TextCursorInput,
  Upload,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImportLessonModal } from "@/components/custom/ImportLessonModal";
import { useYouTubeSegmentPlayer } from "@/components/player/useYouTubeSegmentPlayer";
import { LessonThumbnail } from "@/components/ui/LessonThumbnail";
import { LevelBadge } from "@/components/ui/LevelBadge";
import { AiExplainModal } from "@/components/workspace/AiExplainModal";
import { ArrangeCanvas } from "@/components/workspace/ArrangeCanvas";
import { LessonCompleteCard } from "@/components/workspace/LessonCompleteCard";
import { LessonPickerModal } from "@/components/workspace/LessonPickerModal";
import { TypingCanvas } from "@/components/workspace/TypingCanvas";
import { WatchTranscript } from "@/components/workspace/WatchTranscript";
import {
  WordLookupPopover,
  type WordLookupTarget,
} from "@/components/workspace/WordLookupPopover";
import {
  playErrorSound,
  playKeySound,
  playSuccessSound,
} from "@/core/audio/soundEngine";
import { enProfile } from "@/core/languages";
import { toLocalDateKey } from "@/core/progress/activity";
import {
  applyArrangeHint,
  applyWordInput,
  type ArrangeState,
  calculateMetrics,
  commitActiveWord,
  createArrangeState,
  createInitialMetrics,
  createModeSegmentState,
  placeArrangeTile,
  revealNextHint,
  type SegmentTypingState,
  type TypingMetrics,
  type WordsToTypeLevel,
} from "@/core/typing-engine";
import type {
  DisplayMode,
  Lesson,
  LessonSummary,
  PracticeMode,
} from "@/core/types/lesson";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import {
  attachLocalMediaFile,
  getCustomLessonById,
  MAX_STORED_BLOB_BYTES,
  resolveLocalMediaBlob,
  updateCustomLessonSyncOffset,
} from "@/store/customLessons";
import { bumpDailyActivity } from "@/store/activity";
import { getDb } from "@/store/db";
import {
  type AutoReplayInterval,
  type SegmentRepeatCount,
  usePreferencesStore,
} from "@/store/preferences";
import {
  clearSegmentMistake,
  recordSegmentMistake,
} from "@/store/vocab";
import { useCustomLessons } from "@/store/useCustomLessons";
import { useFavorites } from "@/store/useFavorites";
import { useSearchParams } from "next/navigation";

interface PracticeWorkspaceProps {
  summaries: LessonSummary[];
  defaultLesson: Lesson | null;
}

const FALLBACK_EMPTY_LESSON: Lesson = {
  id: "empty",
  youtubeId: "dQw4w9WgXcQ",
  targetLang: "en",
  category: "daily-life",
  level: "A2",
  durationSec: 60,
  title: "Loading lesson",
  channel: "ShadowKino",
  tags: ["english"],
  segments: [
    {
      id: 1,
      start: 0,
      end: 5,
      text: "Practice English every day.",
      translations: { fa: "هر روز انگلیسی تمرین کنید." },
    },
  ],
};

interface SessionState {
  lessonId: string;
  segmentIndex: number;
  lessonCompleted: boolean;
  metrics: TypingMetrics;
}

interface ScopedTypingState {
  scopeKey: string;
  state: SegmentTypingState;
}

interface ScopedArrangeState {
  scopeKey: string;
  state: ArrangeState;
}

function formatSeconds(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function createFreshSession(
  lessonId: string,
  segmentIndex: number
): SessionState {
  return {
    lessonId,
    segmentIndex,
    lessonCompleted: false,
    metrics: createInitialMetrics(),
  };
}

const SPEED_OPTIONS = [0.5, 0.75, 0.85, 1, 1.25, 1.5] as const;
const AUTO_REPLAY_OPTIONS: AutoReplayInterval[] = [0, 2, 5, 10];
const REPEAT_OPTIONS: SegmentRepeatCount[] = [1, 2, 3, 0];
const SEGMENT_REPLAY_PAUSE_MS = 350;

export function PracticeWorkspace({
  summaries,
  defaultLesson,
}: PracticeWorkspaceProps) {
  const tHome = useTranslations("home");
  const tModes = useTranslations("modes");
  const tLib = useTranslations("library");
  const tWork = useTranslations("workspace");
  const tDisplay = useTranslations("displayModes");
  const tTool = useTranslations("toolbar");
  const tCat = useTranslations("categories");
  const tAi = useTranslations("aiExplain");
  const tPicker = useTranslations("lessonPicker");
  const tCustom = useTranslations("customLesson");

  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRtl = locale === "fa";

  const { customLessons, customSummaries, loaded: customLessonsLoaded } =
    useCustomLessons();

  const allSummaries = useMemo(
    () => [...summaries, ...customSummaries],
    [summaries, customSummaries]
  );

  const [lessonCache, setLessonCache] = useState<Record<string, Lesson>>(() =>
    defaultLesson ? { [defaultLesson.id]: defaultLesson } : {}
  );
  const [fetchErrorId, setFetchErrorId] = useState<string | null>(null);

  const requestedLessonId = searchParams.get("lesson");
  const foundIdx = allSummaries.findIndex((l) => l.id === requestedLessonId);
  const activeSummaryIndex = foundIdx >= 0 ? foundIdx : 0;
  const activeSummary = allSummaries[activeSummaryIndex] ?? allSummaries[0];
  const matchedCustomRecord = activeSummary
    ? customLessons.find((c) => c.id === activeSummary.id)
    : undefined;
  const cachedActiveLesson = activeSummary
    ? (lessonCache[activeSummary.id] ?? matchedCustomRecord)
    : undefined;
  const activeLesson =
    cachedActiveLesson ?? defaultLesson ?? FALLBACK_EMPTY_LESSON;
  const requestedSegmentNumber = Number.parseInt(
    searchParams.get("segment") ?? "",
    10
  );
  const initialSegmentIndex =
    activeLesson.id === requestedLessonId &&
    Number.isFinite(requestedSegmentNumber) &&
    requestedSegmentNumber > 0
      ? requestedSegmentNumber - 1
      : 0;
  const headerMeta = activeSummary ?? activeLesson;
  const isLoadingLesson = Boolean(
    activeSummary &&
      !cachedActiveLesson &&
      fetchErrorId !== activeSummary.id &&
      (!activeSummary.isCustom || !customLessonsLoaded)
  );

  useEffect(() => {
    if (!activeSummary) return;
    const targetId = activeSummary.id;
    if (lessonCache[targetId] || matchedCustomRecord) return;

    if (activeSummary.isCustom || targetId.startsWith("custom-")) {
      let active = true;
      getCustomLessonById(targetId)
        .then((record) => {
          if (!active) return;
          if (record) {
            setFetchErrorId(null);
            setLessonCache((prev) => ({ ...prev, [targetId]: record }));
          } else {
            setFetchErrorId(targetId);
          }
        })
        .catch(() => {
          if (active) setFetchErrorId(targetId);
        });
      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    fetch(`/api/lessons/${encodeURIComponent(targetId)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<Lesson>;
      })
      .then((data) => {
        setFetchErrorId(null);
        setLessonCache((prev) => ({ ...prev, [targetId]: data }));
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setFetchErrorId(targetId);
      });

    return () => controller.abort();
  }, [activeSummary, lessonCache, matchedCustomRecord]);

  const [localMediaState, setLocalMediaState] = useState<{
    lessonId: string;
    url: string | null;
    checked: boolean;
  }>({ lessonId: "", url: null, checked: false });

  const activeSourceType = headerMeta.sourceType ?? "youtube";
  const activeLocalUrl =
    activeSourceType === "local" && localMediaState.lessonId === headerMeta.id
      ? localMediaState.url
      : null;
  const needsReattach =
    activeSourceType === "local" &&
    localMediaState.lessonId === headerMeta.id &&
    localMediaState.checked &&
    !localMediaState.url;

  useEffect(() => {
    if (activeSourceType !== "local") return;
    const lessonId = headerMeta.id;
    let active = true;
    let objectUrl: string | null = null;

    resolveLocalMediaBlob(lessonId).then((blob) => {
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
      }
      setLocalMediaState({
        lessonId,
        url: objectUrl,
        checked: true,
      });
    });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [activeSourceType, headerMeta.id]);

  const handleReattachFile = async (file: File | undefined) => {
    if (!file) return;
    await attachLocalMediaFile(
      headerMeta.id,
      file,
      file.size <= MAX_STORED_BLOB_BYTES
    );
    const objectUrl = URL.createObjectURL(file);
    setLocalMediaState({
      lessonId: headerMeta.id,
      url: objectUrl,
      checked: true,
    });
  };

  const [syncOffsetScope, setSyncOffsetScope] = useState<{
    lessonId: string;
    offset: number;
  }>({ lessonId: "", offset: 0 });
  const activeSyncOffset =
    syncOffsetScope.lessonId === headerMeta.id
      ? syncOffsetScope.offset
      : (headerMeta.syncOffsetSec ?? 0);

  const updateSyncOffset = (nextOffset: number) => {
    const rounded = Number(Math.max(-30, Math.min(30, nextOffset)).toFixed(2));
    setSyncOffsetScope({ lessonId: headerMeta.id, offset: rounded });
    if (headerMeta.isCustom) {
      void updateCustomLessonSyncOffset(headerMeta.id, rounded);
    }
  };

  // User preferences
  const showTranslation = usePreferencesStore((s) => s.showTranslation);
  const setShowTranslation = usePreferencesStore((s) => s.setShowTranslation);
  const practiceFont = usePreferencesStore((s) => s.practiceFont);
  const displayMode = usePreferencesStore((s) => s.displayMode);
  const setDisplayMode = usePreferencesStore((s) => s.setDisplayMode);
  const autoReplay = usePreferencesStore((s) => s.autoReplay);
  const setAutoReplay = usePreferencesStore((s) => s.setAutoReplay);
  const wordsToType = usePreferencesStore((s) => s.wordsToType);
  const setWordsToType = usePreferencesStore((s) => s.setWordsToType);
  const skipPunctuation = usePreferencesStore((s) => s.skipPunctuation);
  const setSkipPunctuation = usePreferencesStore((s) => s.setSkipPunctuation);
  const blurUpcoming = usePreferencesStore((s) => s.blurUpcoming);
  const setBlurUpcoming = usePreferencesStore((s) => s.setBlurUpcoming);
  const playbackRate = usePreferencesStore((s) => s.playbackRate);
  const setPlaybackRate = usePreferencesStore((s) => s.setPlaybackRate);
  const keySound = usePreferencesStore((s) => s.keySound);
  const errorSound = usePreferencesStore((s) => s.errorSound);
  const segmentRepeatCount = usePreferencesStore((s) => s.segmentRepeatCount);
  const setSegmentRepeatCount = usePreferencesStore(
    (s) => s.setSegmentRepeatCount
  );
  const dailyGoalSegments = usePreferencesStore((s) => s.dailyGoalSegments);

  const { favoriteIds, toggleFavorite } = useFavorites();
  const isFavorite = favoriteIds.has(activeLesson.id);

  // Active mode & UI modals
  const [activeMode, setActiveMode] = useState<PracticeMode>("type");
  const [explainOpen, setExplainOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [lookupTarget, setLookupTarget] = useState<WordLookupTarget | null>(
    null
  );
  const [isZenMode, setIsZenMode] = useState(false);
  const [todaySegments, setTodaySegments] = useState(0);
  const [mistakeIndices, setMistakeIndices] = useState<number[]>([]);
  const [reviewState, setReviewState] = useState<{
    lessonId: string;
    queue: number[];
  } | null>(null);

  // Lesson-scoped session state (resets cleanly when activeLesson.id changes)
  const [sessionState, setSessionState] = useState<SessionState>(() => (createFreshSession(activeLesson.id, initialSegmentIndex)));

  const currentSession: SessionState =
    sessionState.lessonId === activeLesson.id
      ? sessionState
      : createFreshSession(activeLesson.id, initialSegmentIndex);

  const segmentIndex = Math.min(
    currentSession.segmentIndex,
    activeLesson.segments.length - 1
  );
  const activeSegment =
    activeLesson.segments[segmentIndex] ?? activeLesson.segments[0];
  const lessonCompleted = currentSession.lessonCompleted;
  const metrics = currentSession.metrics;

  const typingMode: "type" | "fill" | "write" =
    activeMode === "fill" || activeMode === "write" ? activeMode : "type";

  // Scope-keyed typing state
  const typingScopeKey = `${activeLesson.id}:${activeSegment.id}:${typingMode}:${wordsToType}:${skipPunctuation}`;
  const [scopedTyping, setScopedTyping] = useState<ScopedTypingState>(() => ({
    scopeKey: typingScopeKey,
    state: createModeSegmentState(
      typingMode,
      activeSegment.id,
      activeSegment.text,
      enProfile,
      { wordsToType, skipPunctuation }
    ),
  }));

  const typingState: SegmentTypingState =
    scopedTyping.scopeKey === typingScopeKey
      ? scopedTyping.state
      : createModeSegmentState(
          typingMode,
          activeSegment.id,
          activeSegment.text,
          enProfile,
          { wordsToType, skipPunctuation }
        );

  // Scope-keyed arrange state
  const arrangeScopeKey = `${activeLesson.id}:${activeSegment.id}`;
  const [scopedArrange, setScopedArrange] = useState<ScopedArrangeState>(() => ({
    scopeKey: arrangeScopeKey,
    state: createArrangeState(activeSegment.id, activeSegment.text, enProfile),
  }));

  const arrangeState: ArrangeState =
    scopedArrange.scopeKey === arrangeScopeKey
      ? scopedArrange.state
      : createArrangeState(activeSegment.id, activeSegment.text, enProfile);

  const isActiveSegmentCompleted =
    activeMode === "arrange"
      ? arrangeState.isCompleted
      : typingState.isCompleted;

  const reviewQueue =
    reviewState?.lessonId === activeLesson.id ? reviewState.queue : null;

  const startedAtMsRef = useRef<number | null>(null);
  const completedSegmentsRef = useRef<Set<number>>(new Set());
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const autoReplayTimerRef = useRef<number | null>(null);
  const segmentPlayCountRef = useRef(0);
  const segmentStatsRef = useRef({ key: "", wrong: 0, hints: 0 });

  const bumpSegmentStat = useCallback(
    (kind: "wrong" | "hint") => {
      const key = `${activeLesson.id}:${segmentIndex}`;
      if (segmentStatsRef.current.key !== key) {
        segmentStatsRef.current = { key, wrong: 0, hints: 0 };
      }
      if (kind === "wrong") segmentStatsRef.current.wrong += 1;
      else segmentStatsRef.current.hints += 1;
    },
    [activeLesson.id, segmentIndex]
  );

  const clearTimers = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (autoReplayTimerRef.current !== null) {
      window.clearTimeout(autoReplayTimerRef.current);
      autoReplayTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearTimers();
    startedAtMsRef.current = null;
    completedSegmentsRef.current = new Set();
    segmentPlayCountRef.current = 0;
    segmentStatsRef.current = { key: "", wrong: 0, hints: 0 };
  }, [activeLesson.id, clearTimers]);

  // Live count of segments completed today (for the daily goal chip)
  useEffect(() => {
    const db = getDb();
    if (!db) return;
    const sub = liveQuery(() =>
      db.activity.get(toLocalDateKey(Date.now()))
    ).subscribe({
      next: (row) => setTodaySegments(row?.segments ?? 0),
    });
    return () => sub.unsubscribe();
  }, []);

  // Live list of segments with recorded mistakes in the active lesson
  useEffect(() => {
    const db = getDb();
    if (!db) return;
    const lessonId = activeLesson.id;
    const sub = liveQuery(() =>
      db.mistakes.where("lessonId").equals(lessonId).toArray()
    ).subscribe({
      next: (rows) =>
        setMistakeIndices(
          rows
            .map((r) => r.segmentIndex)
            .filter((i) => i < activeLesson.segments.length)
            .sort((a, b) => a - b)
        ),
    });
    return () => sub.unsubscribe();
  }, [activeLesson.id, activeLesson.segments.length]);

  const segmentCompletedRef = useRef(isActiveSegmentCompleted);
  const autoReplayRef = useRef(autoReplay);
  const segmentRepeatRef = useRef(segmentRepeatCount);
  const replayRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    segmentCompletedRef.current = isActiveSegmentCompleted;
    autoReplayRef.current = autoReplay;
    segmentRepeatRef.current = segmentRepeatCount;
  }, [isActiveSegmentCompleted, autoReplay, segmentRepeatCount]);

  const handleSegmentReachedEnd = useCallback(() => {
    setFocusSignal((n) => n + 1);
    if (activeMode === "watch" || segmentCompletedRef.current) {
      return;
    }

    segmentPlayCountRef.current += 1;
    const repeat = segmentRepeatRef.current;
    const shouldRepeat =
      repeat === 0 || segmentPlayCountRef.current < repeat;

    if (!shouldRepeat && autoReplayRef.current === 0) return;

    if (autoReplayTimerRef.current !== null) {
      window.clearTimeout(autoReplayTimerRef.current);
    }
    autoReplayTimerRef.current = window.setTimeout(
      () => {
        autoReplayTimerRef.current = null;
        if (!segmentCompletedRef.current) {
          void replayRef.current();
        }
      },
      shouldRepeat ? SEGMENT_REPLAY_PAUSE_MS : autoReplayRef.current * 1000
    );
  }, [activeMode, setFocusSignal]);

  const handleWatchSegmentChange = useCallback(
    (idx: number) => {
      setSessionState((prev) => {
        const base =
          prev.lessonId === activeLesson.id
            ? prev
            : createFreshSession(activeLesson.id, initialSegmentIndex);
        return { ...base, segmentIndex: idx };
      });
    },
    [activeLesson.id, initialSegmentIndex]
  );

  const {
    containerRef: playerContainerRef,
    playbackState,
    hasStarted: playerHasStarted,
    isReady: playerReady,
    error: playerError,
    playSegment,
    replayActiveSegment,
    togglePlayPause,
    pause: pausePlayer,
    retry: retryPlayer,
  } = useYouTubeSegmentPlayer({
    youtubeId: headerMeta.youtubeId,
    sourceType: activeSourceType,
    localMediaUrl: activeLocalUrl,
    syncOffsetSec: activeSyncOffset,
    segments: activeLesson.segments,
    segmentsReady: !isLoadingLesson,
    activeSegmentIndex: segmentIndex,
    mode: activeMode,
    playbackRate,
    onSegmentReachedEnd: handleSegmentReachedEnd,
    onWatchSegmentChange: handleWatchSegmentChange,
  });

  useEffect(() => {
    replayRef.current = replayActiveSegment;
  }, [replayActiveSegment]);

  const goToSegment = useCallback(
    (nextIndex: number, autoplayIfStarted = true) => {
      clearTimers();
      segmentPlayCountRef.current = 0;
      const clamped = Math.max(
        0,
        Math.min(nextIndex, activeLesson.segments.length - 1)
      );
      setSessionState((prev) => {
        const base =
          prev.lessonId === activeLesson.id
            ? prev
            : createFreshSession(activeLesson.id, initialSegmentIndex);
        return {
          ...base,
          segmentIndex: clamped,
          lessonCompleted: false,
        };
      });
      setFocusSignal((n) => n + 1);

      const targetSeg = activeLesson.segments[clamped];
      if (targetSeg && autoplayIfStarted && playerHasStarted) {
        void playSegment(targetSeg);
      }
    },
    [
      activeLesson.id,
      activeLesson.segments,
      clearTimers,
      initialSegmentIndex,
      playSegment,
      playerHasStarted,
      setFocusSignal,
    ]
  );

  const handleRestartLesson = useCallback(() => {
    clearTimers();
    segmentPlayCountRef.current = 0;
    startedAtMsRef.current = null;
    completedSegmentsRef.current = new Set();
    setReviewState(null);

    const firstSeg = activeLesson.segments[0];
    setSessionState(createFreshSession(activeLesson.id, 0));
    setScopedTyping({
      scopeKey: `${activeLesson.id}:${firstSeg.id}:${typingMode}:${wordsToType}:${skipPunctuation}`,
      state: createModeSegmentState(
        typingMode,
        firstSeg.id,
        firstSeg.text,
        enProfile,
        { wordsToType, skipPunctuation }
      ),
    });
    setScopedArrange({
      scopeKey: `${activeLesson.id}:${firstSeg.id}`,
      state: createArrangeState(firstSeg.id, firstSeg.text, enProfile),
    });
    setFocusSignal((n) => n + 1);

    if (playerHasStarted) {
      void playSegment(firstSeg);
    }
  }, [
    activeLesson.id,
    activeLesson.segments,
    clearTimers,
    playSegment,
    playerHasStarted,
    skipPunctuation,
    typingMode,
    wordsToType,
    setFocusSignal,
    setReviewState,
  ]);

  const startMistakeReview = useCallback(() => {
    if (mistakeIndices.length === 0) return;
    setReviewState({ lessonId: activeLesson.id, queue: mistakeIndices });
    setActiveMode((m) => (m === "watch" || m === "arrange" ? "type" : m));
    goToSegment(mistakeIndices[0], true);
  }, [activeLesson.id, goToSegment, mistakeIndices, setActiveMode, setReviewState]);

  const openLookup = useCallback(
    (rawWord: string, segIdx: number) => {
      setLookupTarget({
        word: rawWord,
        contextSentence: activeLesson.segments[segIdx]?.text ?? "",
        lessonId: activeLesson.id,
        lessonTitle: activeLesson.title,
        segmentIndex: segIdx,
      });
    },
    [activeLesson.id, activeLesson.segments, activeLesson.title, setLookupTarget]
  );

  const persistProgress = useCallback(
    async (
      completedSegId: number,
      segIdx: number,
      nextMetrics: TypingMetrics,
      finishedLesson: boolean,
      sessionMode: PracticeMode
    ) => {
      const db = getDb();
      if (!db) return;

      completedSegmentsRef.current.add(completedSegId);
      const completedArr = Array.from(completedSegmentsRef.current);

      const existing = await db.progress.get(activeLesson.id);
      await db.progress.put({
        lessonId: activeLesson.id,
        lastSegmentIndex: segIdx,
        completedSegments: completedArr,
        bestWpm: Math.max(existing?.bestWpm ?? 0, nextMetrics.wpm),
        bestAccuracy: Math.max(
          existing?.bestAccuracy ?? 0,
          nextMetrics.accuracy
        ),
        updatedAt: Date.now(),
      });

      if (finishedLesson) {
        await db.sessions.add({
          lessonId: activeLesson.id,
          mode: sessionMode,
          wpm: nextMetrics.wpm,
          accuracy: nextMetrics.accuracy,
          durationSec: Math.max(1, Math.round(nextMetrics.elapsedMs / 1000)),
          completedAt: Date.now(),
        });
      }
    },
    [activeLesson.id]
  );

  const nextReviewIndex = reviewQueue?.find((i) => i > segmentIndex);

  const handleSegmentCompleted = useCallback(
    (nextMetrics: TypingMetrics, sessionMode: PracticeMode) => {
      clearTimers();
      playSuccessSound(keySound);

      const isFinal = reviewQueue
        ? nextReviewIndex === undefined
        : segmentIndex >= activeLesson.segments.length - 1;
      void persistProgress(
        activeSegment.id,
        segmentIndex,
        nextMetrics,
        isFinal,
        sessionMode
      );
      void bumpDailyActivity(1);

      const stats =
        segmentStatsRef.current.key === `${activeLesson.id}:${segmentIndex}`
          ? segmentStatsRef.current
          : { wrong: 0, hints: 0 };
      if (stats.wrong > 0 || stats.hints > 0) {
        void recordSegmentMistake({
          lessonId: activeLesson.id,
          segmentIndex,
          sentence: activeSegment.text,
          wrongCount: stats.wrong,
          hintCount: stats.hints,
        });
      } else {
        void clearSegmentMistake(activeLesson.id, segmentIndex);
      }
      segmentStatsRef.current = { key: "", wrong: 0, hints: 0 };

      if (isFinal) {
        pausePlayer();
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          setSessionState((prev) => ({
            ...prev,
            lessonId: activeLesson.id,
            lessonCompleted: true,
          }));
        }, 450);
      } else {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          goToSegment(nextReviewIndex ?? segmentIndex + 1, true);
        }, 500);
      }
    },
    [
      activeLesson.id,
      activeLesson.segments.length,
      activeSegment.id,
      activeSegment.text,
      clearTimers,
      goToSegment,
      keySound,
      nextReviewIndex,
      pausePlayer,
      persistProgress,
      reviewQueue,
      segmentIndex,
    ]
  );

  const handleWordInput = useCallback(
    (rawValue: string) => {
      const now = Date.now();
      if (startedAtMsRef.current === null && rawValue.length > 0) {
        startedAtMsRef.current = now;
      }

      const activeWordBefore =
        typingState.activeWordIndex >= 0
          ? typingState.wordStates[typingState.activeWordIndex]?.input ?? ""
          : "";

      const result = applyWordInput(
        typingState,
        metrics,
        rawValue,
        enProfile,
        now,
        startedAtMsRef.current
      );

      if (result.hadNewError) {
        playErrorSound(errorSound);
        bumpSegmentStat("wrong");
      } else if (rawValue.length > activeWordBefore.length) {
        playKeySound(keySound);
      }

      const justCompleted = !typingState.isCompleted && result.state.isCompleted;
      setScopedTyping({ scopeKey: typingScopeKey, state: result.state });
      setSessionState((prev) => ({
        ...(prev.lessonId === activeLesson.id
          ? prev
          : createFreshSession(activeLesson.id, initialSegmentIndex)),
        metrics: result.metrics,
      }));

      if (justCompleted) {
        handleSegmentCompleted(result.metrics, activeMode);
      }
    },
    [
      activeLesson.id,
      activeMode,
      bumpSegmentStat,
      errorSound,
      handleSegmentCompleted,
      initialSegmentIndex,
      keySound,
      metrics,
      typingScopeKey,
      typingState,
    ]
  );

  const handleCommitWord = useCallback(() => {
    const result = commitActiveWord(typingState);
    if (!result.advanced) {
      playErrorSound(errorSound);
      return;
    }
    playKeySound(keySound);
    setScopedTyping({ scopeKey: typingScopeKey, state: result.state });
    if (result.state.isCompleted) {
      handleSegmentCompleted(metrics, activeMode);
    }
  }, [
    activeMode,
    errorSound,
    handleSegmentCompleted,
    keySound,
    metrics,
    typingScopeKey,
    typingState,
  ]);

  const handleTypingHint = useCallback(() => {
    const nextState = revealNextHint(typingState);
    if (nextState !== typingState) {
      playKeySound(keySound);
      bumpSegmentStat("hint");
      setScopedTyping({ scopeKey: typingScopeKey, state: nextState });
    }
  }, [bumpSegmentStat, keySound, typingScopeKey, typingState]);

  const applyArrangeAction = useCallback(
    (actionResult: ReturnType<typeof placeArrangeTile>, placedChars: number) => {
      if (!actionResult.changed) return;

      const now = Date.now();
      if (startedAtMsRef.current === null) {
        startedAtMsRef.current = now;
      }

      if (actionResult.wasCorrect) {
        playKeySound(keySound);
      } else {
        playErrorSound(errorSound);
        bumpSegmentStat("wrong");
      }

      const nextCorrectChars = actionResult.wasCorrect
        ? metrics.correctChars + placedChars
        : metrics.correctChars;
      const nextTotal = metrics.totalKeystrokes + 1;
      const nextFirstTry = actionResult.wasCorrect
        ? metrics.firstTryCorrectKeystrokes + 1
        : metrics.firstTryCorrectKeystrokes;
      const elapsedMs = Math.max(0, now - startedAtMsRef.current);

      const nextMetrics = calculateMetrics(
        nextCorrectChars,
        nextFirstTry,
        nextTotal,
        elapsedMs
      );

      setScopedArrange({ scopeKey: arrangeScopeKey, state: actionResult.state });
      setSessionState((prev) => ({
        ...(prev.lessonId === activeLesson.id
          ? prev
          : createFreshSession(activeLesson.id, initialSegmentIndex)),
        metrics: nextMetrics,
      }));

      if (!arrangeState.isCompleted && actionResult.state.isCompleted) {
        handleSegmentCompleted(nextMetrics, "arrange");
      }
    },
    [
      activeLesson.id,
      arrangeScopeKey,
      arrangeState.isCompleted,
      bumpSegmentStat,
      errorSound,
      handleSegmentCompleted,
      initialSegmentIndex,
      keySound,
      metrics.correctChars,
      metrics.firstTryCorrectKeystrokes,
      metrics.totalKeystrokes,
    ]
  );

  const handlePlaceArrangeTile = useCallback(
    (tileId: string) => {
      const tile = arrangeState.tiles.find((t) => t.id === tileId);
      const res = placeArrangeTile(arrangeState, tileId);
      applyArrangeAction(res, tile ? tile.text.length + 1 : 0);
    },
    [applyArrangeAction, arrangeState]
  );

  const handleArrangeHint = useCallback(() => {
    const res = applyArrangeHint(arrangeState);
    if (res.changed) {
      bumpSegmentStat("hint");
    }
    const addedId = res.state.placedTileIds[res.state.placedTileIds.length - 1];
    const tile = res.state.tiles.find((t) => t.id === addedId);
    applyArrangeAction(res, tile ? tile.text.length + 1 : 0);
  }, [applyArrangeAction, arrangeState, bumpSegmentStat]);

  const handleTogglePlayPause = useCallback(() => {
    setFocusSignal((n) => n + 1);
    void togglePlayPause();
  }, [setFocusSignal, togglePlayPause]);

  const handleReplay = useCallback(() => {
    clearTimers();
    segmentPlayCountRef.current = 0;
    setFocusSignal((n) => n + 1);
    void replayActiveSegment();
  }, [clearTimers, replayActiveSegment, setFocusSignal]);

  // Sync Zen mode attribute on <html>
  useEffect(() => {
    if (isZenMode) {
      document.documentElement.dataset.zen = "true";
    } else {
      delete document.documentElement.dataset.zen;
    }
    return () => {
      delete document.documentElement.dataset.zen;
    };
  }, [isZenMode]);

  // Global keyboard shortcuts: Tab / Shift+Tab, Alt+[ / Alt+], Alt+Z, Escape (Zen)
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const dialogOpen = Boolean(document.querySelector('[role="dialog"]'));

      if (e.key === "Escape" && isZenMode && !dialogOpen) {
        e.preventDefault();
        setIsZenMode(false);
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.code === "KeyZ") {
          e.preventDefault();
          setIsZenMode((z) => !z);
          return;
        }
        if ((e.code === "BracketLeft" || e.code === "BracketRight") && !dialogOpen) {
          e.preventDefault();
          let nearestIdx = 0;
          let bestDiff = Infinity;
          for (let i = 0; i < SPEED_OPTIONS.length; i += 1) {
            const diff = Math.abs(SPEED_OPTIONS[i] - playbackRate);
            if (diff < bestDiff) {
              bestDiff = diff;
              nearestIdx = i;
            }
          }
          const nextIdx =
            e.code === "BracketLeft"
              ? Math.max(0, nearestIdx - 1)
              : Math.min(SPEED_OPTIONS.length - 1, nearestIdx + 1);
          setPlaybackRate(SPEED_OPTIONS[nextIdx]);
          return;
        }
      }

      if (e.key !== "Tab" || dialogOpen) return;

      e.preventDefault();
      if (e.shiftKey) {
        goToSegment(segmentIndex - 1, true);
      } else {
        handleReplay();
      }
    };

    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, [
    goToSegment,
    handleReplay,
    isZenMode,
    playbackRate,
    segmentIndex,
    setPlaybackRate,
  ]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const modes: {
    id: PracticeMode;
    label: string;
    desc: string;
    icon: typeof Eye;
  }[] = [
    {
      id: "watch",
      label: tModes("watch"),
      desc: tModes("watchDesc"),
      icon: Eye,
    },
    {
      id: "type",
      label: tModes("type"),
      desc: tModes("typeDesc"),
      icon: Keyboard,
    },
    {
      id: "fill",
      label: tModes("fill"),
      desc: tModes("fillDesc"),
      icon: TextCursorInput,
    },
    {
      id: "arrange",
      label: tModes("arrange"),
      desc: tModes("arrangeDesc"),
      icon: LayoutGrid,
    },
    {
      id: "write",
      label: tModes("write"),
      desc: tModes("writeDesc"),
      icon: PenLine,
    },
  ];

  const displayModeOptions: {
    id: DisplayMode;
    label: string;
    icon: typeof RectangleHorizontal;
  }[] = [
    { id: "wide", label: tDisplay("wide"), icon: RectangleHorizontal },
    { id: "split", label: tDisplay("split"), icon: Columns2 },
    { id: "text-focus", label: tDisplay("textFocus"), icon: Minimize2 },
    { id: "expand", label: tDisplay("expand"), icon: Maximize2 },
  ];

  const nextLesson = allSummaries[(activeSummaryIndex + 1) % allSummaries.length];
  const hasNextLesson = allSummaries.length > 1;
  const isPlaying = playbackState === "playing";
  const progressPct =
    ((segmentIndex + (isActiveSegmentCompleted ? 1 : 0)) /
      activeLesson.segments.length) *
    100;

  return (
    <>
      <div
        className={cn(
          "mx-auto space-y-6 px-4 py-5 sm:px-6 sm:py-6",
          displayMode === "wide" || displayMode === "expand"
            ? "max-w-7xl"
            : "max-w-6xl"
        )}
      >
        {/* Main Workspace Card */}
        <section className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
          {/* Top Lesson & Live Stats Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3.5 py-3 sm:px-5 sm:py-3.5">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <LevelBadge level={headerMeta.level} size="lg" showLabel />
                <span className="rounded-lg bg-subtle px-2 py-0.5 text-[11px] font-semibold text-secondary">
                  {tCat(headerMeta.category)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted ltr-isolate">
                  <Clock className="h-3.5 w-3.5" />
                  {formatSeconds(headerMeta.durationSec)}
                </span>
                <span className="text-xs text-muted">•</span>
                <span className="font-en text-xs font-medium text-secondary ltr-isolate">
                  {headerMeta.channel}
                </span>
              </div>
              <h1 className="truncate font-en text-base font-bold text-primary sm:text-xl ltr-isolate text-start">
                {headerMeta.title}
              </h1>
            </div>

            {/* Live Stats + Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {isLoadingLesson && (
                <span className="rounded-xl bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">
                  {tWork("loadingLesson")}
                </span>
              )}
              <div className="flex items-center gap-1.5 rounded-xl border border-border bg-page px-3 py-1.5 text-xs">
                <span className="font-bold text-primary">
                  {tHome("segmentLabel", {
                    current: segmentIndex + 1,
                    total: activeLesson.segments.length,
                  })}
                </span>
                <span className="text-border-strong">|</span>
                <span className="text-muted">{tWork("wpm")}:</span>
                <span className="font-mono font-bold text-accent">
                  {metrics.wpm}
                </span>
                <span className="text-border-strong">|</span>
                <span className="text-muted">{tWork("accuracy")}:</span>
                <span className="font-mono font-bold text-[var(--typing-correct)]">
                  {metrics.accuracy}%
                </span>
              </div>

              <div
                data-tour="daily-goal"
                title={tWork("dailyGoalChip", {
                  done: todaySegments,
                  goal: dailyGoalSegments,
                })}
                className={cn(
                  "flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold",
                  todaySegments >= dailyGoalSegments
                    ? "border-[var(--typing-correct)]/40 bg-[var(--typing-correct)]/10 text-[var(--typing-correct)]"
                    : "border-border bg-page text-secondary"
                )}
              >
                <Flame className="h-3.5 w-3.5 text-orange-500" />
                <span className="font-mono ltr-isolate">
                  {todaySegments}/{dailyGoalSegments}
                </span>
              </div>

              <button
                type="button"
                data-tour="switch-video"
                onClick={() => setPickerOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{tPicker("trigger")}</span>
              </button>

              <button
                type="button"
                data-tour="add-video"
                onClick={() => setImportOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-soft/50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tCustom("addButton")}</span>
              </button>

              <button
                type="button"
                data-tour="ai-explain"
                onClick={() => setExplainOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{tAi("button")}</span>
              </button>

              <button
                type="button"
                onClick={handleRestartLesson}
                title={tWork("restart")}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-2.5 py-1.5 text-xs font-semibold text-secondary transition-colors hover:border-border-strong hover:text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => toggleFavorite(activeLesson.id)}
                aria-label={
                  isFavorite ? tHome("favoriteRemove") : tHome("favoriteAdd")
                }
                title={
                  isFavorite ? tHome("favoriteRemove") : tHome("favoriteAdd")
                }
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  isFavorite
                    ? "border-amber-400/50 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "border-border bg-page text-secondary hover:border-border-strong hover:text-primary"
                )}
              >
                <Star
                  className={cn("h-3.5 w-3.5", isFavorite && "fill-current")}
                />
              </button>

              <button
                type="button"
                onClick={() => setShowTranslation(!showTranslation)}
                title={
                  showTranslation
                    ? tHome("hideTranslation")
                    : tHome("showTranslation")
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-2.5 py-1.5 text-xs font-semibold text-secondary transition-colors hover:border-border-strong hover:text-primary"
              >
                {showTranslation ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span className="hidden xl:inline">
                  {showTranslation
                    ? tHome("hideTranslation")
                    : tHome("showTranslation")}
                </span>
              </button>

              <button
                type="button"
                data-tour="zen"
                onClick={() => setIsZenMode((z) => !z)}
                title={`${tWork("zen")} (Alt+Z)`}
                aria-pressed={isZenMode}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                  isZenMode
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-page text-secondary hover:border-border-strong hover:text-primary"
                )}
              >
                <Focus className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{tWork("zen")}</span>
              </button>
            </div>
          </div>

          {/* Mode Bar + Dual/Multi Display Mode Switcher */}
          <div className="flex flex-col gap-2 border-b border-border bg-page/60 px-3.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5">
            <div
              data-tour="modes"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
            >
              {modes.map(({ id, label, desc, icon: Icon }) => {
                const selected = activeMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={desc}
                    onClick={() => setActiveMode(id)}
                    className={cn(
                      "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                      selected
                        ? "bg-accent text-accent-foreground shadow-sm"
                        : "border border-border bg-surface text-secondary hover:border-border-strong hover:text-primary"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Display Modes: Wide (Full-Width) | Split (Side-by-Side) | Text Focus | Expand */}
            <div
              data-tour="layouts"
              className="no-scrollbar flex items-center gap-1 self-start overflow-x-auto rounded-xl border border-border bg-surface p-1 sm:self-auto"
            >
              {displayModeOptions.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDisplayMode(id)}
                  title={label}
                  className={cn(
                    "inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    displayMode === id
                      ? "bg-accent-soft text-accent"
                      : "text-muted hover:text-primary"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Practice Toolbar */}
          <div
            data-tour="controls"
            className="no-scrollbar flex items-center gap-x-4 gap-y-2 overflow-x-auto border-b border-border bg-surface px-3.5 py-2 text-xs whitespace-nowrap sm:flex-wrap sm:overflow-visible sm:px-5"
          >
            {activeMode === "type" && (
              <>
                <label className="flex items-center gap-1.5">
                  <span className="text-muted">{tTool("wordsToType")}:</span>
                  <select
                    value={wordsToType}
                    onChange={(e) =>
                      setWordsToType(e.target.value as WordsToTypeLevel)
                    }
                    className="rounded-lg border border-border bg-page px-2 py-1 text-xs font-medium text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="all">{tTool("all")}</option>
                    <option value="moderate">{tTool("moderate")}</option>
                    <option value="light">{tTool("light")}</option>
                    <option value="first-letters">
                      {tTool("firstLetters")}
                    </option>
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-1.5 text-secondary">
                  <input
                    type="checkbox"
                    checked={blurUpcoming}
                    onChange={(e) => setBlurUpcoming(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span>{tTool("blurUpcoming")}</span>
                </label>
              </>
            )}

            {(activeMode === "type" ||
              activeMode === "fill" ||
              activeMode === "write") && (
              <label className="flex cursor-pointer items-center gap-1.5 text-secondary">
                <input
                  type="checkbox"
                  checked={skipPunctuation}
                  onChange={(e) => setSkipPunctuation(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>{tTool("skipPunctuation")}</span>
              </label>
            )}

            {activeMode !== "watch" && (
              <>
                <label className="flex items-center gap-1.5">
                  <span className="text-muted">{tTool("repeat")}:</span>
                  <select
                    value={segmentRepeatCount}
                    onChange={(e) =>
                      setSegmentRepeatCount(
                        Number(e.target.value) as SegmentRepeatCount
                      )
                    }
                    className="rounded-lg border border-border bg-page px-2 py-1 font-mono text-xs font-medium text-primary focus:border-accent focus:outline-none ltr-isolate"
                  >
                    {REPEAT_OPTIONS.map((count) => (
                      <option key={count} value={count}>
                        {count === 0 ? tTool("repeatInfinite") : `${count}×`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-1.5">
                  <span className="text-muted">{tTool("autoReplay")}:</span>
                  <select
                    value={autoReplay}
                    onChange={(e) =>
                      setAutoReplay(
                        Number(e.target.value) as AutoReplayInterval
                      )
                    }
                    className="rounded-lg border border-border bg-page px-2 py-1 text-xs font-medium text-primary focus:border-accent focus:outline-none"
                  >
                    {AUTO_REPLAY_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec === 0
                          ? tTool("autoReplayOff")
                          : tTool("autoReplaySeconds", { sec })}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {activeMode !== "watch" &&
              (mistakeIndices.length > 0 || reviewQueue !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    if (reviewQueue !== null) {
                      setReviewState(null);
                    } else {
                      startMistakeReview();
                    }
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                    reviewQueue !== null
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400"
                  )}
                >
                  <Target className="h-3.5 w-3.5" />
                  <span>
                    {reviewQueue !== null
                      ? tTool("exitReview")
                      : tTool("practiceMistakes", {
                          count: mistakeIndices.length,
                        })}
                  </span>
                </button>
              )}

            <label className="flex items-center gap-1.5">
              <span className="text-muted">{tTool("speed")}:</span>
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="rounded-lg border border-border bg-page px-2 py-1 font-mono text-xs font-medium text-primary focus:border-accent focus:outline-none ltr-isolate"
              >
                {SPEED_OPTIONS.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}x
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-1">
              <span className="text-muted">{tCustom("syncOffset")}:</span>
              <div className="ltr-isolate inline-flex items-center rounded-lg border border-border bg-page p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => updateSyncOffset(activeSyncOffset - 0.25)}
                  className="rounded-md px-1.5 py-0.5 font-bold text-secondary hover:bg-subtle hover:text-primary"
                >
                  -0.25s
                </button>
                <button
                  type="button"
                  onClick={() => updateSyncOffset(0)}
                  title={tCustom("syncReset")}
                  className={cn(
                    "min-w-[3.2rem] px-1.5 py-0.5 text-center font-bold",
                    activeSyncOffset === 0 ? "text-muted" : "text-accent"
                  )}
                >
                  {activeSyncOffset > 0
                    ? `+${activeSyncOffset.toFixed(2)}s`
                    : `${activeSyncOffset.toFixed(2)}s`}
                </button>
                <button
                  type="button"
                  onClick={() => updateSyncOffset(activeSyncOffset + 0.25)}
                  className="rounded-md px-1.5 py-0.5 font-bold text-secondary hover:bg-subtle hover:text-primary"
                >
                  +0.25s
                </button>
              </div>
            </div>
          </div>

          {/* Segment Progress Bar */}
          <div className="h-1 w-full bg-subtle">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Persistent Video + Practice Stage */}
          <div
            className={cn(
              "relative",
              displayMode === "expand" && "bg-black",
              displayMode === "wide" && "space-y-4 p-4 sm:p-5",
              displayMode === "split" && "grid grid-cols-1 gap-6 p-5 lg:grid-cols-12",
              displayMode === "text-focus" && "p-5"
            )}
          >
            {/* Slot 1: Persistent YouTube Player Container */}
            <div
              className={cn(
                displayMode === "wide" && "w-full space-y-3",
                displayMode === "split" && "space-y-3 lg:col-span-5",
                displayMode === "text-focus" &&
                  "pointer-events-none absolute h-px w-px overflow-hidden opacity-0",
                displayMode === "expand" && "relative mx-auto w-full bg-black"
              )}
            >
              <div
                data-tour="player"
                className={cn(
                  "relative w-full overflow-hidden bg-black",
                  displayMode === "wide" &&
                    "aspect-video max-h-[38vh] min-h-[210px] rounded-2xl border border-border sm:h-[420px] sm:max-h-[62vh] lg:h-[520px]",
                  displayMode === "split" &&
                    "aspect-video rounded-2xl border border-border",
                  displayMode === "expand" &&
                    "aspect-video max-h-[38vh] sm:h-[68vh] sm:max-h-[78vh]"
                )}
              >
                <div
                  ref={playerContainerRef}
                  className="absolute inset-0 z-0 h-full w-full [&>iframe]:h-full [&>iframe]:w-full [&_iframe]:block [&_iframe]:h-full [&_iframe]:w-full"
                />

                {needsReattach ? (
                  <div className="isolate absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 overflow-hidden p-4 text-center text-white">
                    <LessonThumbnail
                      youtubeId={headerMeta.youtubeId}
                      sourceType={activeSourceType}
                      title={headerMeta.title}
                      category={headerMeta.category}
                      className="absolute inset-0 z-0 h-full w-full"
                      imgClassName="opacity-70"
                    />
                    <span className="pointer-events-none absolute inset-0 z-[1] bg-black/55" />
                    <div className="relative z-10 max-w-md space-y-2">
                      <p className="text-sm font-bold">{tCustom("reattachTitle")}</p>
                      <p className="text-xs text-white/85">
                        {tCustom("reattachDesc")}{" "}
                        {headerMeta.mediaFileName && (
                          <span className="font-en font-semibold text-white">
                            ({headerMeta.mediaFileName})
                          </span>
                        )}
                      </p>
                      <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground shadow-lg transition-transform hover:scale-105">
                        <Upload className="h-4 w-4" />
                        <span>{tCustom("reattachBtn")}</span>
                        <input
                          type="file"
                          accept="video/*,audio/*,.mp4,.webm,.mov,.mkv,.mp3,.m4a,.wav,.ogg"
                          onChange={(e) =>
                            void handleReattachFile(e.target.files?.[0])
                          }
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  (!playerReady || Boolean(playerError)) && (
                    <div className="isolate absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden text-white">
                      <LessonThumbnail
                        youtubeId={headerMeta.youtubeId}
                        sourceType={activeSourceType}
                        title={headerMeta.title}
                        category={headerMeta.category}
                        className="absolute inset-0 z-0 h-full w-full"
                        imgClassName="opacity-85"
                      />
                      <span className="pointer-events-none absolute inset-0 z-[1] bg-black/40" />

                      {playerError ? (
                        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => void retryPlayer()}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground shadow-lg transition-transform hover:scale-105"
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span>{tWork("retryVideo")}</span>
                          </button>
                          {activeSourceType === "youtube" && (
                            <a
                              href={`https://www.youtube.com/watch?v=${headerMeta.youtubeId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/30 bg-black/65 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                            >
                              <ExternalLink className="h-4 w-4" />
                              <span>{tWork("openOnYoutube")}</span>
                            </a>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setFocusSignal((n) => n + 1);
                            void playSegment(activeSegment);
                          }}
                          className="group relative z-10 flex h-full w-full flex-col items-center justify-center"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-xl transition-transform group-hover:scale-105">
                            <Play className="h-7 w-7 fill-current" />
                          </span>
                          <span className="mt-3 rounded-full bg-black/65 px-4 py-1.5 text-xs font-semibold backdrop-blur-sm">
                            {playbackState === "loading"
                              ? tWork("loadingVideo")
                              : tWork("clickToPlay")}
                          </span>
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>

              {playerError && displayMode !== "text-focus" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
                  <span>{tWork("playerError")}</span>
                  <button
                    type="button"
                    onClick={() => void retryPlayer()}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1 font-semibold hover:bg-amber-500/15"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{tWork("retryVideo")}</span>
                  </button>
                </div>
              )}

              {(displayMode === "wide" || displayMode === "split") && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-page px-3 py-2 sm:px-3.5">
                  <button
                    type="button"
                    disabled={segmentIndex === 0}
                    onClick={() => goToSegment(segmentIndex - 1)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-subtle hover:text-primary disabled:opacity-40"
                  >
                    {isRtl ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronLeft className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">
                      {tHome("prevSegment")}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlayPause}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      <span>{isPlaying ? tWork("pause") : tWork("play")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReplay}
                      title={`${tWork("replay")} (Tab)`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:text-primary"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="hidden font-mono text-[10px] sm:inline">
                        Tab
                      </span>
                    </button>

                    <span className="hidden font-mono text-xs text-muted md:inline ltr-isolate">
                      {formatSeconds(activeSegment.start)} –{" "}
                      {formatSeconds(activeSegment.end)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={segmentIndex >= activeLesson.segments.length - 1}
                    onClick={() => goToSegment(segmentIndex + 1)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-subtle hover:text-primary disabled:opacity-40"
                  >
                    <span className="hidden sm:inline">
                      {tHome("nextSegment")}
                    </span>
                    {isRtl ? (
                      <ChevronLeft className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Slot 2: Active Mode Canvas */}
            <div
              data-tour="practice"
              className={cn(
                displayMode === "wide" && "w-full space-y-4",
                displayMode === "split" &&
                  "flex flex-col justify-between space-y-4 lg:col-span-7",
                displayMode === "text-focus" &&
                  "mx-auto w-full max-w-3xl space-y-5 py-3",
                displayMode === "expand" &&
                  "z-20 border-t border-white/15 bg-black/80 p-4 text-white backdrop-blur-md md:absolute md:inset-x-6 md:bottom-4 md:rounded-2xl md:border"
              )}
            >
              {(displayMode === "text-focus" || displayMode === "expand") && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={segmentIndex === 0}
                      onClick={() => goToSegment(segmentIndex - 1)}
                      className={cn(
                        "rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-40",
                        displayMode === "expand"
                          ? "bg-white/10 text-white hover:bg-white/20"
                          : "border border-border bg-page text-secondary hover:text-primary"
                      )}
                    >
                      {tHome("prevSegment")}
                    </button>

                    <button
                      type="button"
                      onClick={handleTogglePlayPause}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground"
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      <span>{isPlaying ? tWork("pause") : tWork("play")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReplay}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold",
                        displayMode === "expand"
                          ? "bg-white/10 text-white hover:bg-white/20"
                          : "border border-border bg-page text-secondary hover:text-primary"
                      )}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Tab</span>
                    </button>

                    <button
                      type="button"
                      disabled={segmentIndex >= activeLesson.segments.length - 1}
                      onClick={() => goToSegment(segmentIndex + 1)}
                      className={cn(
                        "rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-40",
                        displayMode === "expand"
                          ? "bg-white/10 text-white hover:bg-white/20"
                          : "border border-border bg-page text-secondary hover:text-primary"
                      )}
                    >
                      {tHome("nextSegment")}
                    </button>
                  </div>

                  <span
                    className={cn(
                      "font-mono text-xs ltr-isolate",
                      displayMode === "expand" ? "text-white/75" : "text-muted"
                    )}
                  >
                    {formatSeconds(activeSegment.start)} –{" "}
                    {formatSeconds(activeSegment.end)}
                  </span>
                </div>
              )}

              {activeMode === "watch" ? (
                <WatchTranscript
                  segments={activeLesson.segments}
                  activeIndex={segmentIndex}
                  showTranslation={showTranslation}
                  onSelectSegment={(idx) => goToSegment(idx, true)}
                  onExplainSegment={(idx) => {
                    goToSegment(idx, false);
                    setExplainOpen(true);
                  }}
                  onLookupWord={openLookup}
                />
              ) : lessonCompleted ? (
                <LessonCompleteCard
                  metrics={metrics}
                  totalLines={activeLesson.segments.length}
                  hasNextLesson={hasNextLesson}
                  mistakeCount={mistakeIndices.length}
                  onReviewMistakes={startMistakeReview}
                  onPracticeAgain={handleRestartLesson}
                  onNextLesson={() => {
                    if (nextLesson) {
                      router.push(`/?lesson=${nextLesson.id}`);
                    }
                  }}
                />
              ) : (
                <div
                  className={cn(
                    "space-y-4",
                    displayMode !== "expand" &&
                      "rounded-2xl border border-border bg-page p-5"
                  )}
                >
                  {activeMode === "arrange" ? (
                    <ArrangeCanvas
                      state={arrangeState}
                      practiceFont={practiceFont}
                      onPlaceTile={handlePlaceArrangeTile}
                      onHint={handleArrangeHint}
                      variant={displayMode === "expand" ? "overlay" : "surface"}
                      enlarged={
                        displayMode === "text-focus" || displayMode === "wide"
                      }
                    />
                  ) : (
                    <TypingCanvas
                      state={typingState}
                      practiceFont={practiceFont}
                      blurUpcoming={blurUpcoming}
                      maskMode={
                        activeMode === "fill"
                          ? "fill"
                          : activeMode === "write"
                            ? "write"
                            : "none"
                      }
                      focusSignal={focusSignal}
                      playbackState={playbackState}
                      onWordInput={handleWordInput}
                      onCommitWord={handleCommitWord}
                      onRequestHint={
                        activeMode === "fill" || activeMode === "write"
                          ? handleTypingHint
                          : undefined
                      }
                      onLookupWord={(w) => openLookup(w, segmentIndex)}
                      variant={displayMode === "expand" ? "overlay" : "surface"}
                      enlarged={displayMode === "text-focus"}
                    />
                  )}

                  {showTranslation &&
                    activeSegment.translations.fa.trim().length > 0 && (
                    <div
                      className={cn(
                        "border-t pt-3",
                        displayMode === "expand"
                          ? "border-white/15"
                          : "border-border"
                      )}
                    >
                      <p
                        dir="rtl"
                        className={cn(
                          "font-fa text-right leading-relaxed",
                          displayMode === "expand"
                            ? "text-sm text-white/85"
                            : "text-base text-secondary"
                        )}
                      >
                        {activeSegment.translations.fa}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Categorized Quick Lesson Switcher */}
        <section data-zen-hide className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary">
              {tHome("starterLessons")} ({allSummaries.length})
            </h2>
            <Link
              href="/library"
              className="text-xs font-semibold text-accent hover:underline"
            >
              {tLib("tabAll")} ({allSummaries.length})
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...customSummaries, ...summaries].slice(0, 6).map((lesson) => {
              const isActive = lesson.id === activeLesson.id;
              return (
                <Link
                  key={lesson.id}
                  href={`/?lesson=${lesson.id}`}
                  className={cn(
                    "group flex min-w-0 items-center gap-3 rounded-2xl border p-3 transition-all",
                    isActive
                      ? "border-accent bg-accent-soft/50 shadow-sm"
                      : "border-border bg-surface hover:border-border-strong"
                  )}
                >
                  <LessonThumbnail
                    youtubeId={lesson.youtubeId}
                    sourceType={lesson.sourceType}
                    title={lesson.title}
                    category={lesson.category}
                    className="h-16 w-24 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LevelBadge level={lesson.level} size="sm" showLabel />
                      <span className="rounded bg-page px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                        {tCat(lesson.category)}
                      </span>
                    </div>
                    <p className="truncate font-en text-xs font-bold text-primary ltr-isolate text-start">
                      {lesson.title}
                    </p>
                    <p className="truncate font-en text-[11px] text-muted ltr-isolate text-start">
                      {lesson.channel}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Floating Draggable AI Explain Modal */}
      <AiExplainModal
        open={explainOpen}
        lessonId={activeLesson.id}
        lessonTitle={activeLesson.title}
        segment={activeSegment}
        segmentIndex={segmentIndex}
        totalSegments={activeLesson.segments.length}
        onPrevSegment={() => goToSegment(segmentIndex - 1, false)}
        onNextSegment={() => goToSegment(segmentIndex + 1, false)}
        onClose={() => setExplainOpen(false)}
      />

      {/* Animated Lesson Picker Modal */}
      <LessonPickerModal
        open={pickerOpen}
        lessons={allSummaries}
        activeLessonId={activeLesson.id}
        onSelectLesson={(lessonId) => router.push(`/?lesson=${lessonId}`)}
        onOpenImport={() => setImportOpen(true)}
        onClose={() => setPickerOpen(false)}
      />

      {/* Import Custom Video + Subtitle Modal */}
      <ImportLessonModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onCreated={(lessonId) => router.push(`/?lesson=${lessonId}`)}
      />

      {/* Instant Word Dictionary & Vocab Save Popover */}
      <WordLookupPopover
        target={lookupTarget}
        onClose={() => {
          setLookupTarget(null);
          setFocusSignal((n) => n + 1);
        }}
        onAskAi={() => {
          if (lookupTarget) {
            goToSegment(lookupTarget.segmentIndex, false);
          }
          setExplainOpen(true);
        }}
      />

      {/* Floating Exit Zen Pill */}
      {isZenMode && (
        <button
          type="button"
          onClick={() => setIsZenMode(false)}
          className="animate-kt-fade fixed end-4 top-4 z-50 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-border-strong bg-surface/95 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-lg backdrop-blur-md transition-colors hover:border-accent hover:text-accent"
        >
          <X className="h-3.5 w-3.5" />
          <span>{tWork("exitZen")}</span>
        </button>
      )}
    </>
  );
}
