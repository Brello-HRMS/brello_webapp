import type {
  FinancialMonth,
  PayoutStatus,
  PayrollItemStatus,
  PayrollRun,
  PayrollRunStatus,
} from '../types/payrollConfigTypes';

/**
 * One status vocabulary for payroll, shown everywhere:
 * Draft → Calculated → Published → Paid (plus "Needs attention" for an
 * employee that could not be calculated). API values are unchanged; this only
 * maps them for display.
 */
export type PayrollDisplayStatus =
  | 'draft'
  | 'calculating'
  | 'calculated'
  | 'published'
  | 'paid'
  | 'needs_attention';

export const PAYROLL_STATUS_LABEL: Record<PayrollDisplayStatus, string> = {
  draft: 'Draft',
  calculating: 'Calculating…',
  calculated: 'Calculated',
  published: 'Published',
  paid: 'Paid',
  needs_attention: 'Needs attention',
};

/** Status of a whole run. Locked runs are "Published" until every employee is paid. */
export const getRunDisplayStatus = (
  run: Pick<PayrollRun, 'run_status' | 'is_disbursed'>,
): PayrollDisplayStatus => {
  switch (run.run_status) {
    case 'processing':
      return 'calculating';
    case 'completed':
      return 'calculated';
    case 'locked':
      return run.is_disbursed ? 'paid' : 'published';
    default:
      return 'draft';
  }
};

/** Status of one employee's row in a run. */
export const getItemDisplayStatus = (
  item: { item_status: PayrollItemStatus; payout_status?: PayoutStatus },
  runStatus?: PayrollRunStatus,
): PayrollDisplayStatus => {
  if (item.item_status === 'error') return 'needs_attention';
  if (item.payout_status === 'paid') return 'paid';
  if (item.item_status === 'pending') return 'draft';
  return runStatus === 'locked' ? 'published' : 'calculated';
};

/** Status of a payslip an employee can see (only published payslips are shown to them). */
export const getPayslipDisplayStatus = (payoutStatus?: PayoutStatus): PayrollDisplayStatus =>
  payoutStatus === 'paid' ? 'paid' : 'published';

export const MONTH_OPTIONS: { value: FinancialMonth; label: string }[] = [
  { value: 'jan', label: 'January' },
  { value: 'feb', label: 'February' },
  { value: 'mar', label: 'March' },
  { value: 'apr', label: 'April' },
  { value: 'may', label: 'May' },
  { value: 'jun', label: 'June' },
  { value: 'jul', label: 'July' },
  { value: 'aug', label: 'August' },
  { value: 'sep', label: 'September' },
  { value: 'oct', label: 'October' },
  { value: 'nov', label: 'November' },
  { value: 'dec', label: 'December' },
];

const MONTH_INDEX = Object.fromEntries(MONTH_OPTIONS.map((m, i) => [m.value, i])) as Record<
  FinancialMonth,
  number
>;

export const getMonthLabel = (month?: string | null): string =>
  MONTH_OPTIONS.find((m) => m.value === month)?.label ?? (month ? month.toUpperCase() : '');

export const formatPayPeriod = (month?: string | null, year?: number | null): string =>
  [getMonthLabel(month), year].filter(Boolean).join(' ');

/**
 * The period payroll should be run for next: the month after the latest run,
 * or the current month when there are no runs yet.
 */
export const getNextPayPeriod = (
  runs: Pick<PayrollRun, 'month' | 'year'>[],
  today: Date = new Date(),
): { month: FinancialMonth; year: number } => {
  if (runs.length === 0) {
    return { month: MONTH_OPTIONS[today.getMonth()].value, year: today.getFullYear() };
  }
  const latest = runs.reduce((a, b) =>
    b.year * 12 + MONTH_INDEX[b.month] > a.year * 12 + MONTH_INDEX[a.month] ? b : a,
  );
  const nextIndex = MONTH_INDEX[latest.month] + 1;
  return {
    month: MONTH_OPTIONS[nextIndex % 12].value,
    year: latest.year + Math.floor(nextIndex / 12),
  };
};

/** The most recent run by pay period, if any. */
export const getLatestRun = <T extends Pick<PayrollRun, 'month' | 'year'>>(
  runs: T[],
): T | undefined =>
  runs.reduce<T | undefined>(
    (a, b) =>
      !a || b.year * 12 + MONTH_INDEX[b.month] > a.year * 12 + MONTH_INDEX[a.month] ? b : a,
    undefined,
  );
