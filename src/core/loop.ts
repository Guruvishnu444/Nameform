export type FrameCallback = (nowMs: number, elapsedSec: number, dtSec: number) => void;

/**
 * Manages the single `requestAnimationFrame` loop with delta clamping and tab visibility awareness.
 */
export class AnimationLoop {
  private readonly callback: FrameCallback;
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private isRunning = false;

  private readonly handleVisibilityChange: () => void;

  constructor(callback: FrameCallback) {
    this.callback = callback;

    this.handleVisibilityChange = () => {
      if (!document.hidden) {
        this.lastTimeMs = performance.now();
      }
    };
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private readonly tick = (nowMs: number): void => {
    if (!this.isRunning) {
      return;
    }

    const dtSec = this.lastTimeMs === 0 ? 0.016 : Math.min((nowMs - this.lastTimeMs) / 1000, 0.05);
    this.lastTimeMs = nowMs;

    if (!document.hidden) {
      this.elapsedSec += dtSec;
      this.callback(nowMs, this.elapsedSec, dtSec);
    }

    this.rafId = window.requestAnimationFrame(this.tick);
  };

  public start(): void {
    if (this.isRunning) {
      return;
    }
    this.isRunning = true;
    this.lastTimeMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public renderOnce(): void {
    const now = performance.now();
    this.callback(now, this.elapsedSec, 0);
  }

  public dispose(): void {
    this.stop();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }
}
