"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Html5VideoPlayerAdapter } from "@/core/player/Html5VideoPlayerAdapter";
import { YouTubePlayerAdapter } from "@/core/player/YouTubePlayerAdapter";
import type { PlayerPlaybackState } from "@/core/player/types";
import type {
  LessonSegment,
  LessonSourceType,
  PracticeMode,
} from "@/core/types/lesson";

interface UseYouTubeSegmentPlayerOptions {
  youtubeId: string;
  sourceType?: LessonSourceType;
  localMediaUrl?: string | null;
  syncOffsetSec?: number;
  segments: LessonSegment[];
  segmentsReady?: boolean;
  activeSegmentIndex: number;
  mode: PracticeMode;
  playbackRate: number;
  onSegmentReachedEnd: () => void;
  onWatchSegmentChange: (index: number) => void;
}

interface MountOptions {
  startSeconds?: number;
  autoplay?: boolean;
  forceRemount?: boolean;
  sourceType?: LessonSourceType;
}

function applyOffset(seconds: number, offset: number): number {
  return Math.max(0, Number((seconds + offset).toFixed(2)));
}

/**
 * Manages a persistent video player instance (YouTube IFrame OR local HTML5 `<video>`)
 * with automatic cueing, clean lesson/source switching, error recovery, live
 * subtitle sync offset, and 50ms segment synchronization.
 */
export function useYouTubeSegmentPlayer({
  youtubeId,
  sourceType = "youtube",
  localMediaUrl = null,
  syncOffsetSec = 0,
  segments,
  segmentsReady = true,
  activeSegmentIndex,
  mode,
  playbackRate,
  onSegmentReachedEnd,
  onWatchSegmentChange,
}: UseYouTubeSegmentPlayerOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const adapterRef = useRef<
    YouTubePlayerAdapter | Html5VideoPlayerAdapter | null
  >(null);
  const mountedSourceTypeRef = useRef<LessonSourceType | null>(null);
  const mountedVideoIdRef = useRef<string | null>(null);
  const mountingPromiseRef = useRef<Promise<void> | null>(null);
  const lastAutoSeekAtRef = useRef(0);
  const cuedStartRef = useRef<{ sourceId: string; start: number } | null>(null);

  const mediaSourceId =
    sourceType === "local" ? (localMediaUrl ?? "") : youtubeId;

  const [playbackState, setPlaybackState] =
    useState<PlayerPlaybackState>("idle");
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [readyState, setReadyState] = useState<{
    sourceId: string;
    ready: boolean;
  }>({ sourceId: "", ready: false });
  const [errorState, setErrorState] = useState<{
    sourceId: string;
    message: string;
  } | null>(null);

  // Refs to keep async callbacks & 50ms sync timers fresh
  const mediaSourceIdRef = useRef(mediaSourceId);
  const sourceTypeRef = useRef<LessonSourceType>(sourceType);
  const syncOffsetRef = useRef(syncOffsetSec);
  const modeRef = useRef(mode);
  const segmentsRef = useRef(segments);
  const segmentsReadyRef = useRef(segmentsReady);
  const activeIdxRef = useRef(activeSegmentIndex);
  const onEndRef = useRef(onSegmentReachedEnd);
  const onWatchChangeRef = useRef(onWatchSegmentChange);
  const playbackRateRef = useRef(playbackRate);
  const hasStartedRef = useRef(hasStarted);

  useEffect(() => {
    mediaSourceIdRef.current = mediaSourceId;
    sourceTypeRef.current = sourceType;
    syncOffsetRef.current = syncOffsetSec;
    modeRef.current = mode;
    segmentsRef.current = segments;
    segmentsReadyRef.current = segmentsReady;
    activeIdxRef.current = activeSegmentIndex;
    onEndRef.current = onSegmentReachedEnd;
    onWatchChangeRef.current = onWatchSegmentChange;
    playbackRateRef.current = playbackRate;
    hasStartedRef.current = hasStarted;
  });

  // Update playback rate dynamically when user changes speed
  useEffect(() => {
    adapterRef.current?.setPlaybackRate(playbackRate);
  }, [playbackRate]);

  const mountOrSwitch = useCallback(
    async (targetSourceId: string, options: MountOptions = {}) => {
      const targetType = options.sourceType ?? sourceTypeRef.current;
      if (!targetSourceId) {
        if (adapterRef.current) {
          adapterRef.current.destroy();
          adapterRef.current = null;
          mountedSourceTypeRef.current = null;
          mountedVideoIdRef.current = null;
          mountingPromiseRef.current = null;
          cuedStartRef.current = null;
        }
        return;
      }

      const startSeconds = options.startSeconds ?? 0;
      const autoplay = Boolean(options.autoplay);
      const sourceTypeChanged =
        mountedSourceTypeRef.current !== null &&
        mountedSourceTypeRef.current !== targetType;

      if ((options.forceRemount || sourceTypeChanged) && adapterRef.current) {
        adapterRef.current.destroy();
        adapterRef.current = null;
        mountedSourceTypeRef.current = null;
        mountedVideoIdRef.current = null;
        mountingPromiseRef.current = null;
        cuedStartRef.current = null;
      }

      if (
        adapterRef.current?.isReady() &&
        mountedSourceTypeRef.current === targetType
      ) {
        const adapter = adapterRef.current;
        if (mountedVideoIdRef.current !== targetSourceId) {
          mountedVideoIdRef.current = targetSourceId;
          cuedStartRef.current = {
            sourceId: targetSourceId,
            start: startSeconds,
          };
          if (autoplay) lastAutoSeekAtRef.current = Date.now();
          adapter.loadVideo(targetSourceId, startSeconds, autoplay);
          setCurrentTime(startSeconds);
          setErrorState(null);
          setReadyState({ sourceId: targetSourceId, ready: true });
        } else if (autoplay) {
          lastAutoSeekAtRef.current = Date.now();
          adapter.setPlaybackRate(playbackRateRef.current);
          adapter.seekTo(startSeconds);
          adapter.play();
          setCurrentTime(startSeconds);
        } else if (
          cuedStartRef.current?.sourceId === targetSourceId &&
          Math.abs(cuedStartRef.current.start - startSeconds) > 0.25 &&
          !hasStartedRef.current
        ) {
          cuedStartRef.current = {
            sourceId: targetSourceId,
            start: startSeconds,
          };
          adapter.loadVideo(targetSourceId, startSeconds, false);
          setCurrentTime(startSeconds);
        }
        return;
      }

      if (mountingPromiseRef.current) {
        await mountingPromiseRef.current;
        if (
          adapterRef.current?.isReady() &&
          mountedSourceTypeRef.current === sourceTypeRef.current
        ) {
          const adapter = adapterRef.current;
          const latestSource = mediaSourceIdRef.current;
          if (!latestSource) return;
          if (mountedVideoIdRef.current !== latestSource) {
            mountedVideoIdRef.current = latestSource;
            cuedStartRef.current = {
              sourceId: latestSource,
              start: startSeconds,
            };
            if (autoplay) lastAutoSeekAtRef.current = Date.now();
            adapter.loadVideo(latestSource, startSeconds, autoplay);
          } else if (autoplay) {
            lastAutoSeekAtRef.current = Date.now();
            adapter.setPlaybackRate(playbackRateRef.current);
            adapter.seekTo(startSeconds);
            adapter.play();
          }
          setCurrentTime(startSeconds);
          setErrorState(null);
          setReadyState({ sourceId: latestSource, ready: true });
        }
        return;
      }

      const container = containerRef.current;
      if (!container) return;

      const adapter =
        targetType === "local"
          ? new Html5VideoPlayerAdapter()
          : new YouTubePlayerAdapter();
      adapterRef.current = adapter;
      mountedSourceTypeRef.current = targetType;

      adapter.onStateChange((state) => {
        if (adapterRef.current !== adapter) return;
        setPlaybackState(state);
        if (state === "playing") {
          setHasStarted(true);
          const offset = syncOffsetRef.current;
          const activeSeg = segmentsRef.current[activeIdxRef.current];
          const t = adapter.getCurrentTime();
          const now = Date.now();
          if (modeRef.current !== "watch") {
            if (activeSeg) {
              const segStart = applyOffset(activeSeg.start, offset);
              const segEnd = applyOffset(activeSeg.end, offset);
              if (
                (t < segStart - 0.5 || t >= segEnd - 0.08) &&
                now - lastAutoSeekAtRef.current > 800
              ) {
                lastAutoSeekAtRef.current = now;
                adapter.seekTo(segStart);
              }
            }
          } else {
            const firstSeg = segmentsRef.current[0];
            if (firstSeg) {
              const firstStart = applyOffset(firstSeg.start, offset);
              if (
                t < firstStart - 0.8 &&
                now - lastAutoSeekAtRef.current > 800
              ) {
                lastAutoSeekAtRef.current = now;
                adapter.seekTo(firstStart);
              }
            }
          }
        }
      });

      adapter.onError((message) => {
        if (adapterRef.current !== adapter) return;
        setErrorState({ sourceId: mediaSourceIdRef.current, message });
      });

      cuedStartRef.current = { sourceId: targetSourceId, start: startSeconds };
      if (autoplay) lastAutoSeekAtRef.current = Date.now();

      const mountPromise = adapter
        .mount(container, targetSourceId, startSeconds)
        .then(() => {
          if (adapterRef.current !== adapter) return;
          mountedVideoIdRef.current = targetSourceId;
          adapter.setPlaybackRate(playbackRateRef.current);
          setErrorState(null);
          setReadyState({ sourceId: targetSourceId, ready: true });

          const latestId = mediaSourceIdRef.current;
          const latestType = sourceTypeRef.current;
          if (latestType !== targetType) {
            return;
          }
          if (latestId && latestId !== targetSourceId) {
            const rawStart =
              segmentsRef.current[activeIdxRef.current]?.start ?? startSeconds;
            const latestStart = applyOffset(rawStart, syncOffsetRef.current);
            mountedVideoIdRef.current = latestId;
            cuedStartRef.current = { sourceId: latestId, start: latestStart };
            if (autoplay) lastAutoSeekAtRef.current = Date.now();
            adapter.loadVideo(latestId, latestStart, autoplay);
            setReadyState({ sourceId: latestId, ready: true });
          } else if (autoplay) {
            lastAutoSeekAtRef.current = Date.now();
            adapter.seekTo(startSeconds);
            adapter.play();
            setCurrentTime(startSeconds);
          }
        })
        .catch((err) => {
          if (adapterRef.current !== adapter) return;
          adapter.destroy();
          adapterRef.current = null;
          mountedSourceTypeRef.current = null;
          mountedVideoIdRef.current = null;
          cuedStartRef.current = null;
          setReadyState({ sourceId: targetSourceId, ready: false });
          setErrorState({
            sourceId: targetSourceId,
            message: err instanceof Error ? err.message : "Playback error",
          });
          setHasStarted(false);
        })
        .finally(() => {
          if (mountingPromiseRef.current === mountPromise) {
            mountingPromiseRef.current = null;
          }
        });

      mountingPromiseRef.current = mountPromise;
      await mountPromise;
    },
    []
  );

  const firstSegmentStart = applyOffset(
    segments[0]?.start ?? 0,
    syncOffsetSec
  );

  // Auto-cue player on initial mount and whenever active lesson source or start changes
  useEffect(() => {
    if (!segmentsReady) return;
    const timerId = window.setTimeout(() => {
      void mountOrSwitch(mediaSourceId, {
        startSeconds: firstSegmentStart,
        autoplay: false,
        sourceType,
      });
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [mediaSourceId, sourceType, firstSegmentStart, segmentsReady, mountOrSwitch]);

  const playSegment = useCallback(
    async (segment: LessonSegment) => {
      const targetStart = applyOffset(segment.start, syncOffsetRef.current);
      lastAutoSeekAtRef.current = Date.now();
      setHasStarted(true);
      await mountOrSwitch(mediaSourceIdRef.current, {
        startSeconds: targetStart,
        autoplay: true,
        sourceType: sourceTypeRef.current,
      });
    },
    [mountOrSwitch]
  );

  const replayActiveSegment = useCallback(async () => {
    const seg = segmentsRef.current[activeIdxRef.current];
    if (!seg) return;
    await playSegment(seg);
  }, [playSegment]);

  const togglePlayPause = useCallback(async () => {
    const adapter = adapterRef.current;
    const seg = segmentsRef.current[activeIdxRef.current];

    if (!adapter || !adapter.isReady()) {
      if (seg) await playSegment(seg);
      return;
    }

    setHasStarted(true);

    if (playbackState === "playing") {
      adapter.pause();
    } else {
      const offset = syncOffsetRef.current;
      if (modeRef.current !== "watch" && seg) {
        const segStart = applyOffset(seg.start, offset);
        const segEnd = applyOffset(seg.end, offset);
        const t = adapter.getCurrentTime();
        if (t < segStart - 0.4 || t >= segEnd - 0.1) {
          lastAutoSeekAtRef.current = Date.now();
          adapter.seekTo(segStart);
        }
      }
      adapter.setPlaybackRate(playbackRateRef.current);
      adapter.play();
    }
  }, [playbackState, playSegment]);

  const pause = useCallback(() => {
    adapterRef.current?.pause();
  }, []);

  const seekToTime = useCallback(
    async (seconds: number, autoplay = true) => {
      if (autoplay) setHasStarted(true);
      await mountOrSwitch(mediaSourceIdRef.current, {
        startSeconds: applyOffset(seconds, syncOffsetRef.current),
        autoplay,
        sourceType: sourceTypeRef.current,
      });
    },
    [mountOrSwitch]
  );

  const retry = useCallback(async () => {
    const seg = segmentsRef.current[activeIdxRef.current];
    setHasStarted(true);
    await mountOrSwitch(mediaSourceIdRef.current, {
      startSeconds: applyOffset(seg?.start ?? 0, syncOffsetRef.current),
      autoplay: true,
      forceRemount: true,
      sourceType: sourceTypeRef.current,
    });
  }, [mountOrSwitch]);

  // 50ms sync polling while playing
  useEffect(() => {
    if (playbackState !== "playing") return;

    const id = window.setInterval(() => {
      const adapter = adapterRef.current;
      if (!adapter || !adapter.isReady()) return;

      const t = adapter.getCurrentTime();
      setCurrentTime(t);

      const offset = syncOffsetRef.current;
      const segs = segmentsRef.current;
      const activeIdx = activeIdxRef.current;
      const activeSeg = segs[activeIdx];

      if (modeRef.current === "watch") {
        const matchedIdx = segs.findIndex((s) => {
          const sStart = applyOffset(s.start, offset);
          const sEnd = applyOffset(s.end, offset);
          return t >= sStart && t < sEnd;
        });
        if (matchedIdx !== -1 && matchedIdx !== activeIdx) {
          onWatchChangeRef.current(matchedIdx);
        }
      } else if (activeSeg) {
        const segStart = applyOffset(activeSeg.start, offset);
        const segEnd = applyOffset(activeSeg.end, offset);
        if (
          t < segStart - 0.6 &&
          Date.now() - lastAutoSeekAtRef.current > 900
        ) {
          lastAutoSeekAtRef.current = Date.now();
          adapter.seekTo(segStart);
          return;
        }
        if (t >= segEnd - 0.05) {
          adapter.pause();
          onEndRef.current();
        }
      }
    }, 50);

    return () => window.clearInterval(id);
  }, [playbackState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      adapterRef.current?.destroy();
      adapterRef.current = null;
      mountedSourceTypeRef.current = null;
      mountedVideoIdRef.current = null;
      mountingPromiseRef.current = null;
    };
  }, []);

  const isReady =
    Boolean(mediaSourceId) &&
    readyState.sourceId === mediaSourceId &&
    readyState.ready;
  const error =
    Boolean(mediaSourceId) && errorState?.sourceId === mediaSourceId
      ? errorState.message
      : null;

  return {
    containerRef,
    playbackState,
    hasStarted,
    isReady,
    currentTime,
    error,
    playSegment,
    replayActiveSegment,
    togglePlayPause,
    pause,
    seekToTime,
    retry,
  };
}
