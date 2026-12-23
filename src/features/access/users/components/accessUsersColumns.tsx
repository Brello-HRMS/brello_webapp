import { TableActions } from '../../../../components/common';

import styles from './accessUsersColumns.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { AccessUser } from '../types';

interface AccessUsersColumnsProps {
  onEdit?: (user: AccessUser) => void;
  onDelete?: (user: AccessUser) => void;
}

export const accessUsersColumns = ({
  onEdit,
  onDelete,
}: AccessUsersColumnsProps): ColumnDef<AccessUser>[] => [
  {
    id: 'employee',
    header: 'Employee',
    size: 250,
    cell: (info) => {
      const user = info.row.original;
      const fullName = `${user.firstName} ${user.lastName}`.trim();
      // Initials rather than a third-party avatar service, so names aren't sent off-site.
      const initials = fullName
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

      return (
        <div className={styles.employee}>
          <span className={styles.avatar} aria-hidden="true">
            {initials}
          </span>
          <span className={styles.name}>{fullName}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'department',
    header: 'Department',
    cell: (info) => <span className={styles.muted}>{info.getValue() as string}</span>,
  },
  {
    id: 'assignedRoles',
    header: 'Assigned roles',
    cell: (info) => {
      const roles = info.row.original.assignedRoles;
      return (
        <div className={styles.roles}>
          {roles.map((role) => (
            <span key={role.mappingId} className={styles.roleChip}>
              {role.name}
            </span>
          ))}
        </div>
      );
    },
  },
  {
    id: 'actions',
    header: '',
    size: 100,
    cell: (info) =>
      onEdit || onDelete ? (
        // Keep Edit/Remove clicks from also opening the row.
        <div onClick={(e) => e.stopPropagation()} role="presentation">
          <TableActions
            onEdit={onEdit ? () => onEdit(info.row.original) : undefined}
            onDelete={onDelete ? () => onDelete(info.row.original) : undefined}
          />
        </div>
      ) : null,
  },
];
