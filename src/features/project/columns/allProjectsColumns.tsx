import styles from '../../../pages/client/ClientDetailPage.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Project } from '../types/projectType';

/** Columns for the client-projects list. Rows open the project on click. */
export const allProjectColumns = (): ColumnDef<Project>[] => [
  {
    header: 'Client',
    accessorFn: (row: Project) => row.client?.name || '-',
    id: 'client_name',
    size: 250,
    cell: (info) => (
      <span style={{ fontWeight: '600', color: 'var(--color-text-primary-500)' }}>
        {info.getValue() as string}
      </span>
    ),
  },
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
    cell: (info) => {
      const type = (info.getValue() as string) || '';
      return (
        <span style={{ color: 'var(--color-secondary)' }}>
          {type.charAt(0) + type.slice(1).toLowerCase()}
        </span>
      );
    },
  },
  {
    accessorKey: 'project_status',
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
];
