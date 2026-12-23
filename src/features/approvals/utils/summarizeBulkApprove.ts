import type { SnackbarSeverity } from '../../ToastFeature/ToastMessage';
import type { BulkResult } from '../hooks/useApprovalActions';

interface Noun {
  one: string;
  many: string;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Toast text for one or many approvals made through Promise.allSettled. */
export const summarizeBulkApprove = (
  { succeeded, failed }: BulkResult,
  noun: Noun,
): { message: string; severity: SnackbarSeverity } => {
  const total = succeeded.length + failed.length;
  if (total === 1) {
    return failed.length
      ? { message: failed[0].message || `Couldn't approve this ${noun.one}`, severity: 'error' }
      : { message: `${capitalize(noun.one)} approved`, severity: 'success' };
  }
  if (!failed.length) {
    return { message: `${succeeded.length} ${noun.many} approved`, severity: 'success' };
  }
  if (!succeeded.length) {
    return {
      message: `Couldn't approve ${failed.length} ${noun.many}: ${failed[0].message}`,
      severity: 'error',
    };
  }
  return {
    message: `${succeeded.length} approved, ${failed.length} failed: ${failed[0].message}`,
    severity: 'warning',
  };
};
