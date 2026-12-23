import moment from 'moment';

import { TableActions } from '../../../../components/common';

import styles from './rolesColumns.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Role } from '../types';

interface RolesColumnsProps {
  onEdit?: (role: Role) => void;
  onDelete?: (role: Role) => void;
}

export const rolesColumns = ({ onEdit, onDelete }: RolesColumnsProps): ColumnDef<Role>[] => [
  {
    accessorKey: 'name',
    header: 'Role',
    cell: (info) => info.getValue() as string,
  },
  {
    accessorKey: 'description',
    header: 'Description',
    cell: (info) => <div className={styles.description}>{(info.getValue() as string) || '—'}</div>,
  },
  {
    accessorKey: 'updated_at',
    header: 'Last updated',
    cell: (info) => {
      const val = (info.row.original.updated_at ?? info.row.original.updatedAt) as
        | string
        | undefined;
      return val ? moment(val).format('MMM D, YYYY') : '-';
    },
  },
  {
    id: 'actions',
    header: '',
    cell: (info) =>
      onEdit || (onDelete && !info.row.original.is_system_role) ? (
        // Keep Edit/Delete clicks from also opening the row.
        <div onClick={(e) => e.stopPropagation()} role="presentation">
          <TableActions
            onEdit={onEdit ? () => onEdit(info.row.original) : undefined}
            onDelete={
              onDelete && !info.row.original.is_system_role
                ? () => onDelete(info.row.original)
                : undefined
            }
          />
        </div>
      ) : null,
  },
];
