import { TableActions } from '../../../components/common';
import styles from '../../../pages/client/ClientDetailPage.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Project } from '../types/projectType';

/** Columns for a client's projects. Rows open the project on click. */
interface ProjectColumnProps {
  onEdit?: (project: Project) => void;
  onDelete?: (project: Project) => void;
}

export const projectColumns = ({ onEdit, onDelete }: ProjectColumnProps): ColumnDef<Project>[] => [
  {
    accessorKey: 'name',
    header: 'Project',
    size: 250,
    cell: (info) => (
      <span style={{ fontWeight: '600', color: 'var(--color-text-primary-500)' }}>
        {info.getValue() as string}
      </span>
    ),
  },
  {
    accessorKey: 'project_type',
    header: 'Type',
    size: 150,
    cell: (info) => (
      <span style={{ color: 'var(--color-secondary)' }}>{info.getValue() as string}</span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    size: 150,
    cell: (info) => {
      const status = info.getValue() as string;
      const statusClass =
        status === 'ACTIVE'
          ? styles.completed
          : status === 'DRAFT'
            ? styles.inProgress
            : status === 'ON_HOLD'
              ? styles.onHold
              : status === 'COMPLETED'
                ? styles.completed
                : '';
      return (
        <span className={`${styles.statusTag} ${statusClass}`}>
          {status.charAt(0) + status.slice(1).toLowerCase().replace('_', ' ')}
        </span>
      );
    },
  },
  {
    accessorKey: 'priority',
    header: 'Priority',
    size: 120,
    cell: (info) => {
      const priority = ((info.getValue() as string) || '').toUpperCase();
      const priorityClass =
        priority === 'HIGH'
          ? styles.high
          : priority === 'MEDIUM'
            ? styles.medium
            : priority === 'LOW'
              ? styles.low
              : '';
      return (
        <span className={`${styles.priorityTag} ${priorityClass}`}>
          {priority.charAt(0) + priority.slice(1).toLowerCase()}
        </span>
      );
    },
  },
  {
    accessorKey: 'start_date',
    header: 'Start date',
    size: 150,
    cell: (info) => (
      <span style={{ color: 'var(--color-secondary)' }}>{info.getValue() as string}</span>
    ),
  },
  {
    id: 'actions',
    header: 'Actions',
    size: 140,
    cell: (info) => (
      // Keep Edit/Delete clicks from also opening the row.
      <div onClick={(e) => e.stopPropagation()} role="presentation">
        <TableActions
          onEdit={onEdit ? () => onEdit(info.row.original) : undefined}
          onDelete={onDelete ? () => onDelete(info.row.original) : undefined}
        />
      </div>
    ),
  },
];
