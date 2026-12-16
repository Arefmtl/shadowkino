import type { PlayerPlaybackState, VideoPlayerAdapter } from "./types";

interface YTPlayerInstance {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setPlaybackRate(suggestedRate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  loadVideoById(options: { videoId: string; startSeconds?: number }): void;
  cueVideoById(options: { videoId: string; startSeconds?: number }): void;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

/**
 * Loads the YouTube IFrame Player API script once in the browser.
 */
export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("YouTube IFrame API can only be loaded in a browser.")
    );
  }

  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const existingReady = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error("Timed out waiting for YouTube IFrame API."));
    }, 15000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof existingReady === "function") {
        try {
          existingReady();
        } catch {
          // Ignore errors from any prior external listener
        }
      }
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube IFrame API loaded without YT.Player."));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame API script."));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export class YouTubePlayerAdapter implements VideoPlayerAdapter {
  private player: YTPlayerInstance | null = null;
  private hostEl: HTMLDivElement | null = null;
  private readyTimeoutId: number | null = null;
  private ready = false;
  private destroyed = false;
  private state: PlayerPlaybackState = "idle";
  private listeners = new Set<(state: PlayerPlaybackState) => void>();
  private errorListeners = new Set<(message: string) => void>();

  private emitState(next: PlayerPlaybackState): void {
    this.state = next;
    for (const cb of this.listeners) {
      cb(next);
    }
  }

  private emitError(message: string): void {
    this.emitState("error");
    for (const cb of this.errorListeners) {
      cb(message);
    }
  }

  isReady(): boolean {
    return this.ready && !this.destroyed && this.player !== null;
  }

  onError(cb: (message: string) => void): () => void {
    this.errorListeners.add(cb);
    return () => {
      this.errorListeners.delete(cb);
    };
  }

  async mount(
    container: HTMLElement,
    sourceId: string,
    startSeconds = 0
  ): Promise<void> {
    this.destroy();
    this.destroyed = false;
    this.ready = false;
    this.emitState("loading");

    const YT = await loadYouTubeIframeApi();
    if (this.destroyed) return;

    const host = document.createElement("div");
    host.className = "h-full w-full";
    host.style.width = "100%";
    host.style.height = "100%";
    container.replaceChildren(host);
    this.hostEl = host;

    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const clearReadyTimeout = () => {
        if (this.readyTimeoutId !== null) {
          window.clearTimeout(this.readyTimeoutId);
          this.readyTimeoutId = null;
        }
      };

      this.readyTimeoutId = window.setTimeout(() => {
        this.readyTimeoutId = null;
        if (!settled && !this.destroyed) {
          settled = true;
          const msg = "Timed out waiting for YouTube player readiness.";
          this.emitError(msg);
          reject(new Error(msg));
        }
      }, 15000);

      this.player = new YT.Player(host, {
        videoId: sourceId,
        width: "100%",
        height: "100%",
        playerVars: {
          enablejsapi: 1,
          origin: window.location.origin,
          disablekb: 1,
          cc_load_policy: 0,
          iv_load_policy: 3,
          rel: 0,
          playsinline: 1,
          modestbranding: 1,
          ...(startSeconds > 0
            ? { start: Math.floor(Math.max(0, startSeconds)) }
            : {}),
        },
        events: {
          onReady: () => {
            clearReadyTimeout();
            if (this.destroyed) return;
            const iframe = container.querySelector("iframe");
            if (iframe) {
              iframe.style.width = "100%";
              iframe.style.height = "100%";
              iframe.style.display = "block";
              iframe.setAttribute("allowfullscreen", "true");
            }
            if (startSeconds > 0) {
              try {
                this.player?.cueVideoById({
                  videoId: sourceId,
                  startSeconds,
                });
              } catch {
                // Ignore cue failure if player is already initializing start param
              }
            }
            this.ready = true;
            this.emitState("paused");
            if (!settled) {
              settled = true;
              resolve();
            }
          },
          onStateChange: (event) => {
            if (this.destroyed) return;
            switch (event.data) {
              case YT.PlayerState.PLAYING:
                this.emitState("playing");
                break;
              case YT.PlayerState.PAUSED:
              case YT.PlayerState.CUED:
                this.emitState("paused");
                break;
              case YT.PlayerState.BUFFERING:
                this.emitState("loading");
                break;
              case YT.PlayerState.ENDED:
                this.emitState("ended");
                break;
              default:
                break;
            }
          },
          onError: (event) => {
            clearReadyTimeout();
            if (this.destroyed) return;
            const msg = `YouTube player error (code ${event.data}).`;
            this.emitError(msg);
            if (!settled) {
              settled = true;
              reject(new Error(msg));
            }
          },
        },
      });
    });
  }

  loadVideo(sourceId: string, startSeconds = 0, autoplay = false): void {
    if (!this.player || !this.ready || this.destroyed) return;
    try {
      if (autoplay) {
        this.player.loadVideoById({ videoId: sourceId, startSeconds });
      } else {
        this.player.cueVideoById({ videoId: sourceId, startSeconds });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to switch video.";
      this.emitError(msg);
    }
  }

  play(): void {
    if (!this.player || !this.ready || this.destroyed) return;
    this.player.playVideo();
  }

  pause(): void {
    if (!this.player || !this.ready || this.destroyed) return;
    this.player.pauseVideo();
  }

  seekTo(seconds: number): void {
    if (!this.player || !this.ready || this.destroyed) return;
    this.player.seekTo(Math.max(0, seconds), true);
  }

  setPlaybackRate(rate: number): void {
    if (!this.player || !this.ready || this.destroyed) return;
    try {
      this.player.setPlaybackRate(rate);
    } catch {
      // Ignore unsupported rate values reported by some embeds
    }
  }

  getCurrentTime(): number {
    if (!this.player || !this.ready || this.destroyed) return 0;
    try {
      return this.player.getCurrentTime() || 0;
    } catch {
      return 0;
    }
  }

  getDuration(): number {
    if (!this.player || !this.ready || this.destroyed) return 0;
    try {
      return this.player.getDuration() || 0;
    } catch {
      return 0;
    }
  }

  getState(): PlayerPlaybackState {
    return this.state;
  }

  onStateChange(cb: (state: PlayerPlaybackState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  destroy(): void {
    this.destroyed = true;
    this.ready = false;
    if (this.readyTimeoutId !== null) {
      window.clearTimeout(this.readyTimeoutId);
      this.readyTimeoutId = null;
    }
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        // Ignore teardown errors
      }
      this.player = null;
    }
    if (this.hostEl) {
      this.hostEl.remove();
      this.hostEl = null;
    }
  }
}
