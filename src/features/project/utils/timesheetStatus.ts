/**
 * The API has two "waiting for review" states (SUBMITTED and
 * PENDING_APPROVAL). People only need to know it is waiting, so both read as
 * "Pending approval" and are filtered together.
 */
export const PENDING_TIMESHEET_STATUSES = ['SUBMITTED', 'PENDING_APPROVAL'] as const;

export const isPendingTimesheetStatus = (status?: string | null) =>
  !!status && (PENDING_TIMESHEET_STATUSES as readonly string[]).includes(status);

export const isLockedTimesheetStatus = (status?: string | null) =>
  isPendingTimesheetStatus(status) || status === 'APPROVED';

export const timesheetStatusLabel = (status?: string | null): string => {
  if (!status) return '';
  if (isPendingTimesheetStatus(status)) return 'Pending approval';
  const s = status.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export type TimesheetStatusTone = 'pending' | 'approved' | 'rejected' | 'draft';

export const timesheetStatusTone = (status?: string | null): TimesheetStatusTone => {
  if (isPendingTimesheetStatus(status)) return 'pending';
  if (status === 'APPROVED') return 'approved';
  if (status === 'REJECTED') return 'rejected';
  return 'draft';
};
