import { useEffect, useRef } from 'react';

type Task = {
  intervalMs: number;
  run: () => void;
  lastRun: number;
};

// The Timer: widget instances register their refresh rate here instead of
// each running its own interval. A single tick loop checks who is due.
class Timer {
  private tasks = new Map<string, Task>();
  private handle: ReturnType<typeof setInterval> | null = null;

  register(id: string, intervalMs: number, run: () => void) {
    this.tasks.set(id, { intervalMs, run, lastRun: Date.now() });
    this.ensureRunning();
  }

  unregister(id: string) {
    this.tasks.delete(id);
    if (this.tasks.size === 0) this.stop();
  }

  private ensureRunning() {
    if (this.handle !== null) return;
    this.handle = setInterval(() => this.tick(), 1000);
  }

  private stop() {
    if (this.handle === null) return;
    clearInterval(this.handle);
    this.handle = null;
  }

  private tick() {
    const now = Date.now();
    for (const task of this.tasks.values()) {
      if (now - task.lastRun >= task.intervalMs) {
        task.lastRun = now;
        task.run();
      }
    }
  }
}

export const timer = new Timer();

/** Registers `callback` to run every `refreshRateSeconds` while mounted. */
export function useTimer(id: string, refreshRateSeconds: number, callback: () => void) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    timer.register(id, refreshRateSeconds * 1000, () => callbackRef.current());
    return () => timer.unregister(id);
  }, [id, refreshRateSeconds]);
}
