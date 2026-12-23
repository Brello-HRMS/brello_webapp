import { describe, expect, it } from 'vitest';

import { describeRecurrence } from './recurrence';

describe('describeRecurrence', () => {
  it('describes each frequency', () => {
    expect(describeRecurrence(null)).toBe('Does not repeat');
    expect(describeRecurrence({ frequency: 'DAILY', interval: 1, anchor_date: '2026-12-01' })).toBe(
      'Every day',
    );
    expect(
      describeRecurrence({
        frequency: 'WEEKLY',
        interval: 2,
        weekdays: [4, 1],
        anchor_date: '2026-12-07',
      }),
    ).toBe('Every 2 weeks on Mon, Thu');
    expect(
      describeRecurrence({
        frequency: 'MONTHLY',
        interval: 1,
        anchor_date: '2027-01-31',
        end_date: '2027-06-30',
      }),
    ).toBe('Every month on day 31, until 2027-06-30');
  });
});
