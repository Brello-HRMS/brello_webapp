import { useEffect, useState } from 'react';

import { formatTimer, timerSeconds, type AttendanceTimer } from './timer';

interface LiveTimerProps {
  timer: AttendanceTimer;
  /** Show seconds (HH:MM:SS). Defaults to true; false shows HH:MM. */
  withSeconds?: boolean;
}

/**
 * Renders the worked time and re-renders only itself while it runs, so the
 * page around it does not re-render every second.
 */
export function LiveTimer({ timer, withSeconds = true }: LiveTimerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer.running) return;
    const id = setInterval(() => setNow(Date.now()), withSeconds ? 1000 : 15_000);
    return () => clearInterval(id);
  }, [timer, withSeconds]);

  // `now` can predate a timer that was just (re)started; never count backwards.
  return <>{formatTimer(timerSeconds(timer, Math.max(now, timer.since)), withSeconds)}</>;
}
