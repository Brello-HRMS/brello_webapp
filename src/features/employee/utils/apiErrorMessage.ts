/** The server's message from an API error, whatever shape the interceptor left it in. */
export const apiErrorMessage = (err: unknown, fallback: string): string => {
  const e = err as {
    data?: { message?: unknown };
    response?: { data?: { message?: unknown } };
    message?: unknown;
  };
  const msg = e?.data?.message ?? e?.response?.data?.message ?? e?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return typeof msg === 'string' && msg ? msg : fallback;
};
