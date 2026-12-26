import { envVars } from './envVars';

/**
 * Sends browser errors to the API (POST /client-errors), which writes them
 * to the server's error log next to server errors. No third-party service.
 * At most 10 different errors per page load; repeats are sent once.
 */
const APP = 'webapp';
const MAX_REPORTS = 10;
const sent = new Set<string>();

export function reportError(error: unknown, extra?: { requestId?: string }): void {
  if (import.meta.env.MODE === 'test' || !envVars.BRELLO_BASE_API) return;
  const err = error instanceof Error ? error : new Error(String(error));
  const key = `${err.message}|${err.stack?.split('\n')[1] ?? ''}`;
  if (sent.has(key) || sent.size >= MAX_REPORTS) return;
  sent.add(key);

  const body = JSON.stringify({
    app: APP,
    message: err.message.slice(0, 2000) || 'Unknown error',
    stack: err.stack?.slice(0, 8000),
    url: window.location.pathname.slice(0, 500),
    release: import.meta.env.VITE_RELEASE || undefined,
    requestId: extra?.requestId,
  });
  try {
    void fetch(`${envVars.BRELLO_BASE_API}/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Reporting must never break the page.
  }
}

/** Reports uncaught errors and unhandled promise rejections. Call once. */
export function installErrorReporter(): void {
  window.addEventListener('error', (event) => {
    reportError(event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason);
  });
}
