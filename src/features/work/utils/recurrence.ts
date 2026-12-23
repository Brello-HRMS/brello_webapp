import type { WorkRecurrence, WorkRecurrenceFrequency } from '../types/workTypes';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Monday-first order for the weekday picker */
export const WEEKDAY_PICKER_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

const UNIT: Record<WorkRecurrenceFrequency, [string, string]> = {
  DAILY: ['day', 'days'],
  WEEKLY: ['week', 'weeks'],
  MONTHLY: ['month', 'months'],
};

/** "Every 2 weeks on Mon, Thu" · "Every month on day 31" */
export const describeRecurrence = (rule: WorkRecurrence | null | undefined): string => {
  if (!rule) return 'Does not repeat';
  const interval = Math.max(1, rule.interval || 1);
  const [one, many] = UNIT[rule.frequency];
  let text = interval === 1 ? `Every ${one}` : `Every ${interval} ${many}`;
  if (rule.frequency === 'WEEKLY' && rule.weekdays?.length) {
    const ordered = WEEKDAY_PICKER_ORDER.filter((d) => rule.weekdays?.includes(d));
    text += ` on ${ordered.map((d) => WEEKDAY_SHORT[d]).join(', ')}`;
  }
  if (rule.frequency === 'MONTHLY' && rule.anchor_date) {
    text += ` on day ${Number(rule.anchor_date.slice(8, 10))}`;
  }
  if (rule.end_date) text += `, until ${rule.end_date.slice(0, 10)}`;
  return text;
};
