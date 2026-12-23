import { Download, Eye } from 'lucide-react';

import { IssuedLetterStatusBadge } from '../components/IssuedLetterStatusBadge/IssuedLetterStatusBadge';

import styles from './issuedLetterColumns.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { IssuedLetter } from '../types/letterTypes';

interface IssuedLetterColumnProps {
  employeeNameById: Record<string, string>;
  categoryNameById: Record<string, string>;
  onView: (letter: IssuedLetter) => void;
  onDownload: (letter: IssuedLetter) => void;
}

/** One row per issued letter, newest first (sorting is done by the page). */
export const issuedLetterColumns = ({
  employeeNameById,
  categoryNameById,
  onView,
  onDownload,
}: IssuedLetterColumnProps): ColumnDef<IssuedLetter>[] => [
  {
    id: 'letter',
    header: 'Letter',
    size: 280,
    cell: ({ row }) => (
      <div className={styles.letterCell}>
        <span className={styles.title}>{row.original.title}</span>
        <span className={styles.number}>{row.original.letter_number}</span>
      </div>
    ),
  },
  {
    id: 'employee',
    header: 'Employee',
    size: 200,
    cell: ({ row }) => employeeNameById[row.original.employee_id] || '—',
  },
  {
    id: 'category',
    header: 'Category',
    size: 160,
    cell: ({ row }) => (
      <span className={styles.muted}>{categoryNameById[row.original.category_id] || '—'}</span>
    ),
  },
  {
    id: 'issued',
    header: 'Issued',
    size: 130,
    cell: ({ row }) => (
      <span className={styles.muted}>
        {new Date(row.original.generated_at).toLocaleDateString()}
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    size: 140,
    cell: ({ row }) => <IssuedLetterStatusBadge status={row.original.delivery_status} />,
  },
  {
    id: 'actions',
    header: '',
    size: 96,
    cell: ({ row }) => (
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.iconButton}
          title="View"
          aria-label={`View ${row.original.letter_number}`}
          onClick={(e) => {
            e.stopPropagation();
            onView(row.original);
          }}
        >
          <Eye size={16} />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          title="Download"
          aria-label={`Download ${row.original.letter_number}`}
          onClick={(e) => {
            e.stopPropagation();
            onDownload(row.original);
          }}
        >
          <Download size={16} />
        </button>
      </div>
    ),
  },
];
