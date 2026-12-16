import type { PlayerPlaybackState, VideoPlayerAdapter } from "./types";

/**
 * Local-file video/audio player adapter backed by a browser-native `<video>`
 * element playing object URLs cleanly with zero network uploads.
 */
export class Html5VideoPlayerAdapter implements VideoPlayerAdapter {
  private video: HTMLVideoElement | null = null;
  private ready = false;
  private destroyed = false;
  private state: PlayerPlaybackState = "idle";
  private listeners = new Set<(state: PlayerPlaybackState) => void>();
  private errorListeners = new Set<(message: string) => void>();
  private readyTimeoutId: number | null = null;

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
    return this.ready && !this.destroyed && this.video !== null;
  }

  onError(cb: (message: string) => void): () => void {
    this.errorListeners.add(cb);
    return () => {
      this.errorListeners.delete(cb);
    };
  }

  async mount(
    container: HTMLElement,
    sourceUrl: string,
    startSeconds = 0
  ): Promise<void> {
    this.destroy();
    this.destroyed = false;
    this.ready = false;
    this.emitState("loading");

    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.className = "h-full w-full bg-black object-contain";
    video.style.width = "100%";
    video.style.height = "100%";
    video.style.display = "block";
    container.replaceChildren(video);
    this.video = video;

    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const clearTimer = () => {
        if (this.readyTimeoutId !== null) {
          window.clearTimeout(this.readyTimeoutId);
          this.readyTimeoutId = null;
        }
      };

      const finishReady = () => {
        clearTimer();
        if (this.destroyed || this.video !== video) return;
        if (startSeconds > 0 && video.duration > startSeconds) {
          try {
            video.currentTime = startSeconds;
          } catch {
            // Ignore seek failure before playback starts
          }
        }
        this.ready = true;
        this.emitState("paused");
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      this.readyTimeoutId = window.setTimeout(() => {
        this.readyTimeoutId = null;
        if (!settled && !this.destroyed) {
          settled = true;
          const msg = "Timed out loading local media file.";
          this.emitError(msg);
          reject(new Error(msg));
        }
      }, 15000);

      video.addEventListener("loadedmetadata", finishReady, { once: true });
      video.addEventListener("canplay", finishReady, { once: true });
      video.addEventListener("play", () => {
        if (!this.destroyed) this.emitState("playing");
      });
      video.addEventListener("playing", () => {
        if (!this.destroyed) this.emitState("playing");
      });
      video.addEventListener("pause", () => {
        if (!this.destroyed && !video.ended) this.emitState("paused");
      });
      video.addEventListener("waiting", () => {
        if (!this.destroyed) this.emitState("loading");
      });
      video.addEventListener("ended", () => {
        if (!this.destroyed) this.emitState("ended");
      });
      video.addEventListener("error", () => {
        clearTimer();
        if (this.destroyed) return;
        const msg = "Could not decode or play this local media file.";
        this.emitError(msg);
        if (!settled) {
          settled = true;
          reject(new Error(msg));
        }
      });

      video.src = sourceUrl;
      video.load();
    });
  }

  loadVideo(sourceUrl: string, startSeconds = 0, autoplay = false): void {
    const video = this.video;
    if (!video || this.destroyed) return;
    this.ready = false;
    this.emitState("loading");

    const onLoaded = () => {
      if (this.destroyed || this.video !== video) return;
      if (startSeconds > 0) {
        video.currentTime = Math.max(0, startSeconds);
      }
      this.ready = true;
      if (autoplay) {
        void video.play().catch(() => {
          // Ignore browser autoplay rejection
        });
      } else {
        this.emitState("paused");
      }
    };

    video.addEventListener("loadedmetadata", onLoaded, { once: true });
    video.src = sourceUrl;
    video.load();
  }

  play(): void {
    if (!this.video || !this.ready || this.destroyed) return;
    void this.video.play().catch(() => {
      // Ignore browser play interruption
    });
  }

  pause(): void {
    if (!this.video || !this.ready || this.destroyed) return;
    this.video.pause();
  }

  seekTo(seconds: number): void {
    if (!this.video || !this.ready || this.destroyed) return;
    this.video.currentTime = Math.max(0, seconds);
  }

  setPlaybackRate(rate: number): void {
    if (!this.video || !this.ready || this.destroyed) return;
    try {
      this.video.playbackRate = rate;
    } catch {
      // Ignore unsupported rate
    }
  }

  getCurrentTime(): number {
    if (!this.video || !this.ready || this.destroyed) return 0;
    return this.video.currentTime || 0;
  }

  getDuration(): number {
    if (!this.video || !this.ready || this.destroyed) return 0;
    return Number.isFinite(this.video.duration) ? this.video.duration : 0;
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
    if (this.video) {
      try {
        this.video.pause();
        this.video.removeAttribute("src");
        this.video.load();
        this.video.remove();
      } catch {
        // Ignore teardown errors
      }
      this.video = null;
    }
  }
}
