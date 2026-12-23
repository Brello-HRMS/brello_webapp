import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
  mapNotification,
  type RawNotification,
} from '../features/notifications/api/notificationApi';
import {
  NOTIFICATIONS_KEY,
  UNREAD_COUNT_KEY,
} from '../features/notifications/hooks/useNotifications';
import { getAuthResponse } from '../utils/authUtils';
import { envVars } from '../utils/envVars';

import type { Notification } from '../features/notifications/types/notificationTypes';

/**
 * Opens an SSE connection to receive real-time in-app notifications.
 * Mount this once inside the authenticated layout — it stays alive for the
 * session and pushes incoming notifications into the React Query cache,
 * so the notification panel and bell badge update without a page refresh.
 *
 * The JWT is passed as a query param because EventSource cannot set headers.
 */
export function useNotificationStream(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const token: string | undefined = getAuthResponse()?.data?.access_token;
    if (!token) return;

    const url = `${envVars.BRELLO_BASE_API}/notifications/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    const handleSseData = (dataStr: string) => {
      try {
        const raw = JSON.parse(dataStr);
        if (raw.type === 'ATTENDANCE_UPDATED' || raw.event === 'ATTENDANCE_UPDATED') {
          window.dispatchEvent(new CustomEvent('attendance-updated', { detail: raw.today }));
          queryClient.invalidateQueries({ queryKey: ['attendance'] });
          // Only dashboard widgets that depend on attendance; holidays,
          // birthdays, payroll and announcements are unaffected.
          queryClient.invalidateQueries({ queryKey: ['dashboard', 'stats'] });
          queryClient.invalidateQueries({ queryKey: ['dashboard', 'pending-corrections'] });
          return;
        }

        const notification = mapNotification(raw as RawNotification);

        // Only prepend to a list that was loaded; otherwise the panel fetches
        // the full list when it opens (a one-item cache would hide the rest)
        queryClient.setQueryData<Notification[]>(NOTIFICATIONS_KEY, (prev) =>
          prev ? [notification, ...prev] : prev,
        );

        queryClient.setQueryData<number>(UNREAD_COUNT_KEY, (prev = 0) => prev + 1);
      } catch {
        // ignore malformed SSE payloads
      }
    };

    const handleMessage = (event: MessageEvent) => handleSseData(event.data as string);

    es.onmessage = handleMessage;
    es.addEventListener('ATTENDANCE_UPDATED', handleMessage);

    es.onerror = () => {
      // EventSource auto-reconnects natively
    };

    return () => {
      es.removeEventListener('ATTENDANCE_UPDATED', handleMessage);
      es.close();
    };
  }, [queryClient]);
}
