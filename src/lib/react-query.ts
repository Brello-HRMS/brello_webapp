import { QueryClient } from '@tanstack/react-query';

/** The HTTP status of a failed request, whichever client raised it */
const statusOf = (error: unknown): number | undefined => {
  const e = error as { status?: number; response?: { status?: number } } | null;
  return e?.response?.status ?? e?.status;
};

/**
 * Retry once, and only when trying again could help. A 403 or 404 gives the same
 * answer every time; the default of three retries made those pages wait about
 * seven seconds before showing the error.
 */
export const shouldRetry = (failureCount: number, error: unknown): boolean => {
  const status = statusOf(error);
  if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return false;
  }
  return failureCount < 1;
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
      retry: shouldRetry,
    },
  },
});
