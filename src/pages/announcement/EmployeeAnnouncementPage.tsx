import React, { useState, useMemo, useCallback } from 'react';
import { Loader2, Megaphone } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common';
import { useEmployeeAnnouncements } from '../../features/announcement/hooks/useAnnouncement';
import { AnnouncementDetailDrawer } from '../../features/announcement/components/AnnouncementDetailDrawer/AnnouncementDetailDrawer';
import { AnnouncementPriority } from '../../features/announcement/types/announcementTypes';

import styles from './EmployeeAnnouncementPage.module.scss';

import type { EmployeeAnnouncement } from '../../features/announcement/types/announcementTypes';

const PAGE_SIZE = 20;

const PRIORITY_RANK: Record<AnnouncementPriority, number> = {
  [AnnouncementPriority.URGENT]: 0,
  [AnnouncementPriority.IMPORTANT]: 1,
  [AnnouncementPriority.NORMAL]: 2,
};

const PRIORITY_LABEL: Partial<Record<AnnouncementPriority, string>> = {
  [AnnouncementPriority.URGENT]: 'Urgent',
  [AnnouncementPriority.IMPORTANT]: 'Important',
};

/** Plain-text preview of the (markdown/HTML) body. */
const excerpt = (body: string, max = 180) => {
  const text = body
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>`~[\]()!-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
};

const formatDate = (dateStr: string | null | undefined) =>
  dateStr
    ? new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

const EmployeeAnnouncementPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selectedState, setSelected] = useState<EmployeeAnnouncement | null>(null);

  const { items, isLoading, error, refetch, pagination } = useEmployeeAnnouncements({
    page: 1,
    limit,
  });

  // Unread first, then urgent / important, then newest.
  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.is_read !== b.is_read) return a.is_read ? 1 : -1;
        const rank = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (rank !== 0) return rank;
        return new Date(b.published_at ?? 0).getTime() - new Date(a.published_at ?? 0).getTime();
      }),
    [items],
  );
  const unreadCount = items.filter((a) => !a.is_read).length;

  // Deep link from the dashboard card: /announcements/me?id=<id>
  const linkedId = searchParams.get('id');
  const selected =
    selectedState ?? (linkedId ? (items.find((a) => a.id === linkedId) ?? null) : null);

  const handleClose = useCallback(() => {
    setSelected(null);
    if (searchParams.has('id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('id');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const hasMore = pagination ? items.length < pagination.total : false;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Announcements"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread`
            : 'Stay up to date with the latest company announcements.'
        }
      />

      {isLoading ? (
        <div className={styles.loader}>
          <Loader2 className={styles.spin} size={28} />
        </div>
      ) : error && items.length === 0 ? (
        <ErrorState title="Couldn't load announcements" onRetry={() => refetch()} />
      ) : sorted.length === 0 ? (
        <div className={styles.empty}>
          <Megaphone size={28} />
          <p>No announcements yet. New ones will show up here.</p>
        </div>
      ) : (
        <ul className={styles.feed}>
          {sorted.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={`${styles.card} ${a.is_read ? '' : styles.unread}`}
                onClick={() => setSelected(a)}
              >
                <div className={styles.cardTop}>
                  {!a.is_read && <span className={styles.unreadDot} aria-label="Unread" />}
                  <span className={styles.cardTitle}>{a.title}</span>
                  {PRIORITY_LABEL[a.priority] && (
                    <span
                      className={`${styles.priority} ${
                        a.priority === AnnouncementPriority.URGENT
                          ? styles.urgent
                          : styles.important
                      }`}
                    >
                      {PRIORITY_LABEL[a.priority]}
                    </span>
                  )}
                  <span className={styles.cardDate}>{formatDate(a.published_at)}</span>
                </div>
                <p className={styles.cardExcerpt}>{excerpt(a.description_html ?? '')}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className={styles.loadMore}>
          <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
            Show more
          </Button>
        </div>
      )}

      <AnnouncementDetailDrawer announcement={selected} onClose={handleClose} />
    </div>
  );
};

export default EmployeeAnnouncementPage;
