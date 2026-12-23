import moment from 'moment';

/** 135 → "2h 15m", 45 → "45m", 0 → "0m" */
export const formatMinutes = (minutes: number | null | undefined): string => {
  const total = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

/**
 * Parses "1h 30m", "90m", "1.5h", "2h", "45" (minutes) into minutes.
 * Returns null when the input is not a positive duration.
 */
export const parseDuration = (input: string): number | null => {
  const value = input.trim().toLowerCase();
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const n = Number(value);
    return n > 0 ? n : null;
  }
  const match = value.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*m)?$/);
  if (!match || (!match[1] && !match[2])) return null;
  const minutes = Math.round(Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0));
  return minutes > 0 ? minutes : null;
};

export const formatShortDate = (date: string | null | undefined): string =>
  date ? moment(date).format('D MMM') : '';

export const formatLongDate = (date: string | null | undefined): string =>
  date ? moment(date).format('D MMM YYYY') : '';

export const formatRelative = (date: string | null | undefined): string =>
  date ? moment(date).fromNow() : '';

export type DueState = 'overdue' | 'today' | 'soon' | 'later' | 'none';

/** Due-date urgency, ignoring tasks that are already done */
export const getDueState = (dueDate: string | null, isDone: boolean): DueState => {
  if (!dueDate || isDone) return 'none';
  const today = moment().startOf('day');
  const due = moment(dueDate).startOf('day');
  const diff = due.diff(today, 'days');
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'today';
  if (diff <= 3) return 'soon';
  return 'later';
};

export const todayIso = (): string => moment().format('YYYY-MM-DD');
