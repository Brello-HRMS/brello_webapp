import { Pencil, Archive, Trash2, SendHorizonal } from 'lucide-react';

import { ReadersCell } from '../components/ReadersCell/ReadersCell';
import { AnnouncementRowMenu } from '../components/AnnouncementRowMenu/AnnouncementRowMenu';
import { announcementActionsFor } from '../utils/announcementActions';
import { AnnouncementPriority, AnnouncementStatus } from '../types/announcementTypes';

import styles from './adminAnnouncementColumns.module.scss';

import type { Announcement } from '../types/announcementTypes';
import type { ColumnDef } from '@tanstack/react-table';

interface AdminAnnouncementColumnsProps {
  onEdit?: (announcement: Announcement) => void;
  onPublishNow?: (announcement: Announcement) => void;
  onArchive?: (announcement: Announcement) => void;
  onDelete?: (announcement: Announcement) => void;
}

const PRIORITY_LABEL: Record<AnnouncementPriority, string> = {
  [AnnouncementPriority.NORMAL]: 'Normal',
  [AnnouncementPriority.IMPORTANT]: 'Important',
  [AnnouncementPriority.URGENT]: 'Urgent',
};

const PRIORITY_CLASS: Record<AnnouncementPriority, string> = {
  [AnnouncementPriority.NORMAL]: styles.priorityNormal,
  [AnnouncementPriority.IMPORTANT]: styles.priorityImportant,
  [AnnouncementPriority.URGENT]: styles.priorityUrgent,
};

export const STATUS_LABEL: Record<AnnouncementStatus, string> = {
  [AnnouncementStatus.DRAFT]: 'Draft',
  [AnnouncementStatus.SCHEDULED]: 'Scheduled',
  [AnnouncementStatus.PUBLISHED]: 'Published',
  [AnnouncementStatus.ARCHIVED]: 'Archived',
};

const STATUS_CLASS: Record<AnnouncementStatus, string> = {
  [AnnouncementStatus.DRAFT]: styles.statusDraft,
  [AnnouncementStatus.SCHEDULED]: styles.statusScheduled,
  [AnnouncementStatus.PUBLISHED]: styles.statusPublished,
  [AnnouncementStatus.ARCHIVED]: styles.statusArchived,
};

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const adminAnnouncementColumns = ({
  onEdit,
  onPublishNow,
  onArchive,
  onDelete,
}: AdminAnnouncementColumnsProps): ColumnDef<Announcement>[] => [
  {
    id: 'title',
    header: 'Title',
    size: 280,
    cell: (info) => (
      <div className={styles.titleCell}>
        <span className={styles.titleText}>{info.row.original.title}</span>
      </div>
    ),
  },
  {
    id: 'priority',
    header: 'Priority',
    size: 110,
    cell: (info) => {
      const priority = info.row.original.priority;
      return (
        <span className={`${styles.priorityBadge} ${PRIORITY_CLASS[priority]}`}>
          {PRIORITY_LABEL[priority]}
        </span>
      );
    },
  },
  {
    id: 'status',
    header: 'Status',
    size: 130,
    cell: (info) => {
      const status = info.row.original.status;
      return (
        <span className={`${styles.statusBadge} ${STATUS_CLASS[status]}`}>
          {STATUS_LABEL[status]}
        </span>
      );
    },
  },
  {
    id: 'published_at',
    header: 'Published / scheduled',
    size: 180,
    cell: (info) => {
      const { status, published_at, scheduled_at } = info.row.original;
      const date = status === AnnouncementStatus.SCHEDULED ? scheduled_at : published_at;
      return <span className={styles.dateCell}>{formatDate(date)}</span>;
    },
  },
  {
    id: 'created_by',
    header: 'Created by',
    size: 140,
    cell: (info) => (
      <span className={styles.dateCell}>{info.row.original.created_by_name ?? '—'}</span>
    ),
  },
  {
    id: 'read_count',
    header: 'Read',
    size: 80,
    cell: (info) => (
      <ReadersCell
        announcementId={info.row.original.id}
        readCount={info.row.original.read_count ?? 0}
      />
    ),
  },
  {
    id: 'actions',
    header: '',
    size: 56,
    cell: (info) => {
      const a = info.row.original;
      const allowed = announcementActionsFor(a);
      // Only actions that are valid for this announcement's status.
      const items = [
        onEdit && allowed.canEdit
          ? { title: 'Edit', icon: <Pencil size={14} />, action: () => onEdit(a) }
          : null,
        onPublishNow && allowed.canPublishNow
          ? {
              title: 'Publish now',
              icon: <SendHorizonal size={14} />,
              action: () => onPublishNow(a),
            }
          : null,
        onArchive && allowed.canArchive
          ? { title: 'Archive', icon: <Archive size={14} />, action: () => onArchive(a) }
          : null,
        onDelete && allowed.canDelete
          ? {
              title: 'Delete',
              icon: <Trash2 size={14} />,
              action: () => onDelete(a),
              color: 'var(--color-error)',
            }
          : null,
      ].filter((i): i is NonNullable<typeof i> => i !== null);
      return <AnnouncementRowMenu items={items} label={`Actions for ${a.title}`} />;
    },
  },
];
