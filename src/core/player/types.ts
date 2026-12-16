export type PlayerPlaybackState =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "ended"
  | "error";

export interface VideoPlayerAdapter {
  mount(container: HTMLElement, sourceId: string): Promise<void>;
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  onStateChange(cb: (state: PlayerPlaybackState) => void): () => void;
  destroy(): void;
}
