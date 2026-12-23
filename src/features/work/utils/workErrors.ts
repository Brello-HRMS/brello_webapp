import { showToast } from '../../ToastFeature/ShowToast';

/**
 * apiClient rejects with `{ message, status, data }`. The server message may be a
 * string or (for class-validator failures) an array of strings.
 */
export const getWorkErrorMessage = (error: unknown, fallback = 'Something went wrong.'): string => {
  const err = error as { message?: unknown; data?: { message?: unknown } } | null;
  const raw = err?.data?.message ?? err?.message;
  if (Array.isArray(raw)) return raw.filter(Boolean).join(' ') || fallback;
  if (typeof raw === 'string' && raw.trim()) return raw;
  return fallback;
};

export const toastWorkError = (error: unknown, fallback?: string) => {
  showToast(getWorkErrorMessage(error, fallback), 'error');
};
