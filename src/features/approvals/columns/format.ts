import type { CorrectionType } from '../types';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const toDate = (value: string): Date => {
  // Plain dates are calendar days, not instants — avoid a UTC shift.
  if (DATE_ONLY.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
};

export const formatDay = (value?: string | null): string => {
  if (!value) return '—';
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDayRange = (from?: string | null, to?: string | null): string => {
  const start = formatDay(from);
  const end = formatDay(to);
  return !to || start === end ? start : `${start} – ${end}`;
};

export const formatClock = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};

/** "09:30:00" → "9:30 am" */
export const formatTimeOfDay = (value?: string | null): string => {
  if (!value) return '—';
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return value;
  const date = new Date();
  date.setHours(h, m, 0, 0);
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};

export const formatDays = (days: number): string => `${days} ${days === 1 ? 'day' : 'days'}`;

export const formatMoney = (amount: number | null | undefined, currency = 'INR'): string => {
  if (amount == null || Number.isNaN(Number(amount))) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
};

export const CORRECTION_TYPE_LABELS: Record<CorrectionType, string> = {
  AUTO_CHECKOUT: 'Auto check-out',
  MISSED_CHECK_IN: 'Missed check-in',
  MISSED_CHECK_OUT: 'Missed check-out',
  WRONG_TIME: 'Wrong time',
  ABSENT: 'Marked absent',
};
