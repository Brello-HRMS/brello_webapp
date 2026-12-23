import React from 'react';
import { Megaphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { isAdminApp } from '../../../../utils/authUtils';

import styles from './AnnouncementCard.module.scss';

import type { AnnouncementPreview } from '../../types/dashboardTypes';

interface AnnouncementCardProps {
  todayCount: number;
  latest: AnnouncementPreview[];
}

const formatDate = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export const AnnouncementCard: React.FC<AnnouncementCardProps> = ({ todayCount, latest }) => {
  const navigate = useNavigate();
  const listPath = isAdminApp() ? '/announcements' : '/announcements/me';

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <span className={styles.iconWrap}>
            <Megaphone size={18} strokeWidth={1.8} />
          </span>
          <div>
            <div className={styles.title}>Announcements</div>
            <div className={styles.subtitle}>
              {todayCount > 0 ? `${todayCount} new today` : 'Latest from your organisation'}
            </div>
          </div>
        </div>
        <button className={styles.viewAll} onClick={() => navigate(listPath)}>
          View all
        </button>
      </div>

      {latest.length === 0 ? (
        <div className={styles.empty}>No announcements yet</div>
      ) : (
        <ul className={styles.list}>
          {latest.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                className={styles.item}
                onClick={() => navigate(`${listPath}?id=${encodeURIComponent(a.id)}`)}
              >
                <span className={styles.itemTitle}>{a.title}</span>
                <span className={styles.itemDate}>{formatDate(a.publishedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
