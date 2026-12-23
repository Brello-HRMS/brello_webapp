import { ArrowLeft, BellOff, BookCheck, CheckCheck, Loader2, Settings } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import {
  useMarkAllAsRead,
  useMarkAsRead,
  useMarkManyAsRead,
  useNotifications,
} from '../../hooks/useNotifications';
import {
  type Notification as AppNotification,
  type NotificationCounts,
  type NotificationTab,
} from '../../types/notificationTypes';
import { NotificationItem } from '../NotificationItem/NotificationItem';
import { NotificationSettings } from '../NotificationSettings/NotificationSettings';

import styles from './NotificationPanel.module.scss';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const TABS: { key: NotificationTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'requires_action', label: 'Action needed' },
];

const EMPTY_TEXT: Record<NotificationTab, string> = {
  all: 'No notifications yet',
  unread: "You're all caught up",
  requires_action: 'Nothing needs your action',
};

function getDateLabel(isoString?: string): string {
  if (!isoString) return 'Today';
  const date = new Date(isoString.endsWith('Z') ? isoString : `${isoString}Z`);
  if (isNaN(date.getTime())) return 'Today';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const notifDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - notifDate.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function filterNotifications(
  notifications: AppNotification[],
  tab: NotificationTab,
): AppNotification[] {
  switch (tab) {
    case 'unread':
      return notifications.filter((n) => !n.isRead);
    case 'requires_action':
      return notifications.filter((n) => n.requiresAction);
    default:
      return notifications;
  }
}

function groupByDate(
  notifications: AppNotification[],
): { label: string; items: AppNotification[] }[] {
  const groups = new Map<string, AppNotification[]>();
  for (const n of notifications) {
    const label = getDateLabel(n.timestamp);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(n);
  }
  return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<NotificationTab>('all');
  const [showSettings, setShowSettings] = useState(false);

  const handleNotificationNavigate = (ctaUrl: string) => {
    onClose();
    if (ctaUrl.startsWith('http://') || ctaUrl.startsWith('https://')) {
      try {
        const parsed = new URL(ctaUrl);
        if (parsed.origin === window.location.origin) {
          navigate(`${parsed.pathname}${parsed.search}${parsed.hash}`);
        } else {
          navigate(`${parsed.pathname}${parsed.search}`);
        }
        return;
      } catch {
        // Fallback to raw path navigation
      }
    }
    navigate(ctaUrl);
  };

  const { data: notifications = [], isLoading } = useNotifications({ enabled: isOpen });
  const { mutate: markRead } = useMarkAsRead();
  const { mutate: markManyRead } = useMarkManyAsRead();
  const { mutate: markAllRead } = useMarkAllAsRead();

  const counts: NotificationCounts = useMemo(() => {
    const unread = notifications.filter((n) => !n.isRead);
    return {
      all: unread.length,
      unread: unread.length,
      requires_action: unread.filter((n) => !!n.requiresAction).length,
    };
  }, [notifications]);

  const filtered = useMemo(
    () => filterNotifications(notifications, activeTab),
    [notifications, activeTab],
  );

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const handleMarkGroupRead = (label: string) => {
    const ids =
      grouped
        .find((g) => g.label === label)
        ?.items.filter((n) => !n.isRead)
        .map((n) => n.id) ?? [];
    if (ids.length > 0) markManyRead(ids);
  };

  const hasUnreadInGroup = (label: string) =>
    grouped.find((g) => g.label === label)?.items.some((n) => !n.isRead) ?? false;

  // Tabs are hidden while settings are open; settings sit behind the gear in the header.
  const tabsAddon = showSettings ? undefined : (
    <div className={styles.tabsWrapper}>
      <div className={styles.tabs} role="tablist">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={activeTab === key}
            className={`${styles.tab} ${activeTab === key ? styles.activeTab : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
            {counts[key] > 0 && key !== 'all' && (
              <span className={`${styles.badge} ${activeTab === key ? styles.activeBadge : ''}`}>
                {counts[key]}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );

  // "Mark all read" and the settings gear live in the header so they are always reachable.
  const title = showSettings ? (
    <span className={styles.panelTitle}>
      <button
        type="button"
        className={styles.headerIconBtn}
        onClick={() => setShowSettings(false)}
        aria-label="Back to notifications"
        title="Back"
      >
        <ArrowLeft size={16} />
      </button>
      Notification settings
    </span>
  ) : (
    <span className={styles.panelTitle}>
      Notifications
      <span className={styles.headerActions}>
        {counts.unread > 0 && (
          <button type="button" className={styles.markReadBtn} onClick={() => markAllRead()}>
            <CheckCheck size={14} />
            Mark all read
          </button>
        )}
        <button
          type="button"
          className={styles.headerIconBtn}
          onClick={() => setShowSettings(true)}
          aria-label="Notification settings"
          title="Notification settings"
        >
          <Settings size={16} />
        </button>
      </span>
    </span>
  );

  return (
    <Dialog
      title={title}
      open={isOpen}
      onClose={onClose}
      position="right"
      maxWidth="620px"
      headerAddon={tabsAddon}
      contentClassName={styles.noContentPadding}
    >
      <div className={styles.listWrapper}>
        {showSettings ? (
          <NotificationSettings />
        ) : isLoading ? (
          <div className={styles.empty} role="status">
            <Loader2 size={20} className={styles.spin} />
            Loading notifications…
          </div>
        ) : grouped.length === 0 ? (
          <div className={styles.empty}>
            <BellOff size={20} />
            {EMPTY_TEXT[activeTab]}
          </div>
        ) : (
          grouped.map(({ label, items }) => (
            <section key={label}>
              <div className={styles.dateHeader}>
                <div className={styles.dateLabel}>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  {label}
                </div>
                <div className={styles.dateActions}>
                  {hasUnreadInGroup(label) && (
                    <button
                      className={styles.markReadBtn}
                      onClick={() => handleMarkGroupRead(label)}
                    >
                      <BookCheck size={14} />
                      Mark as read
                    </button>
                  )}
                </div>
              </div>

              {items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={markRead}
                  onNavigate={handleNotificationNavigate}
                />
              ))}
            </section>
          ))
        )}
      </div>
    </Dialog>
  );
};
