import { Checkbox, StatusBadge } from '../../../components/common';
import {
  RowActionsMenu,
  type RowAction,
} from '../../department/components/MasterList/RowActionsMenu';
import { resolveAssetUrl } from '../../../utils/assetUrl';
import { getInitials } from '../utils/employeeDisplay';

import styles from './employeeColumns.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Employee } from '../types/employeeType';

interface EmployeeColumnProps {
  /** Rows currently on screen, for "select all on this page" */
  pageRows: Employee[];
  selectedIds: Record<string, boolean>;
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[], selected: boolean) => void;
  getActions: (employee: Employee) => RowAction[];
}

/** Directory table. Row click opens the profile; checkboxes select; "⋯" holds the rest. */
export const employeeColumns = ({
  pageRows,
  selectedIds,
  onToggle,
  onToggleAll,
  getActions,
}: EmployeeColumnProps): ColumnDef<Employee>[] => {
  const pageIds = pageRows.map((r) => r.id);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds[id]);
  const someSelected = pageIds.some((id) => selectedIds[id]);

  return [
    {
      id: 'select',
      size: 48,
      header: () => (
        <Checkbox
          checked={allSelected}
          indeterminate={someSelected && !allSelected}
          aria-label="Select all employees on this page"
          onChange={() => onToggleAll(pageIds, !allSelected)}
        />
      ),
      cell: ({ row }) => (
        // Selecting must not open the profile
        <span onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={!!selectedIds[row.original.id]}
            onChange={() => onToggle(row.original.id)}
            aria-label={`Select ${row.original.firstName} ${row.original.lastName}`}
          />
        </span>
      ),
    },
    {
      id: 'employee',
      header: 'Employee',
      size: 280,
      cell: ({ row }) => {
        const { firstName, lastName, avatar, email } = row.original;
        return (
          <div className={styles.person}>
            {avatar ? (
              <img src={resolveAssetUrl(avatar) ?? undefined} alt="" className={styles.avatar} />
            ) : (
              <span className={styles.avatarFallback} aria-hidden>
                {getInitials(firstName, lastName)}
              </span>
            )}
            <span className={styles.personText}>
              <span className={styles.name}>
                {firstName} {lastName}
              </span>
              <span className={styles.sub}>{email}</span>
            </span>
          </div>
        );
      },
    },
    {
      id: 'designation',
      header: 'Designation',
      size: 180,
      cell: ({ row }) => <span className={styles.muted}>{row.original.designation || '—'}</span>,
    },
    {
      id: 'department',
      header: 'Department',
      size: 180,
      cell: ({ row }) => <span className={styles.muted}>{row.original.department || '—'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      size: 130,
      cell: ({ row }) => (
        <StatusBadge status={row.original.employeeStatus || row.original.status} />
      ),
    },
    {
      id: 'actions',
      header: '',
      size: 56,
      cell: ({ row }) => (
        <RowActionsMenu
          actions={getActions(row.original)}
          label={`Actions for ${row.original.firstName} ${row.original.lastName}`}
        />
      ),
    },
  ];
};
