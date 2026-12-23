export interface AttendanceTimer {
  /** Worked seconds reported by the server at `since`. */
  baseSeconds: number;
  /** Epoch ms when baseSeconds was received. */
  since: number;
  /** True while a session is open and the time keeps counting. */
  running: boolean;
}

export const IDLE_TIMER: AttendanceTimer = { baseSeconds: 0, since: 0, running: false };

const pad = (n: number) => String(n).padStart(2, '0');

export function timerSeconds(timer: AttendanceTimer, now = Date.now()): number {
  if (!timer.running) return timer.baseSeconds;
  return timer.baseSeconds + Math.max(0, Math.floor((now - timer.since) / 1000));
}

export function formatTimer(totalSeconds: number, withSeconds: boolean): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return withSeconds ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}`;
}
