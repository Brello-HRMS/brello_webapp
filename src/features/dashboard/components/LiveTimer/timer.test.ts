import { describe, expect, it } from 'vitest';

import { formatTimer, timerSeconds } from './timer';

describe('attendance timer', () => {
  it('counts from the server value while running', () => {
    const timer = { baseSeconds: 3600, since: 1_000_000, running: true };
    expect(timerSeconds(timer, 1_000_000 + 61_500)).toBe(3661);
    expect(formatTimer(3661, true)).toBe('01:01:01');
    expect(formatTimer(3661, false)).toBe('01:01');
  });

  it('stays put when stopped and never counts backwards', () => {
    expect(timerSeconds({ baseSeconds: 90, since: 5_000, running: false }, 99_000)).toBe(90);
    expect(timerSeconds({ baseSeconds: 90, since: 5_000, running: true }, 1_000)).toBe(90);
  });
});
