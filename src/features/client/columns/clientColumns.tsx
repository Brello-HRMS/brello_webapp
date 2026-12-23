import { TableActions, StatusBadge } from '../../../components/common';
import { Status } from '../../../types/common';
import { resolveAssetUrl } from '../../../utils/assetUrl';

import styles from './clientColumns.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Client } from '../types/clientType';

interface ClientColumnProps {
  isMultiSelectActive: boolean;
  onView: (client: Client) => void;
  onEdit?: (client: Client) => void;
  onDelete?: (client: Client) => void;
}

export const clientColumns = ({
  isMultiSelectActive,
  onView,
  onEdit,
  onDelete,
}: ClientColumnProps): ColumnDef<Client>[] => {
  return [
    {
      accessorKey: 'name',
      header: 'Client Name',
      size: 250,
      cell: (info) => {
        const name = info.getValue() as string;
        const logo = resolveAssetUrl(info.row.original.logo_url || info.row.original.logo);
        const initials = name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        return (
          <div className={styles.nameCell}>
            <div className={`${styles.avatar} ${logo ? styles.avatarWithLogo : ''}`}>
              {logo ? <img src={logo} alt={name} className={styles.avatarImg} /> : initials}
            </div>
            <span className={styles.name}>{name}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'poc_name',
      header: 'POC',
      size: 200,
      cell: (info) => <span className={styles.poc}>{info.getValue() as string}</span>,
    },
    {
      accessorKey: 'projects_count',
      header: 'Projects',
      size: 150,
      cell: (info) => {
        const count = (info.getValue() as number) || 0;
        return <div className={styles.countBadge}>{count}</div>;
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 150,
      cell: (info) => {
        const status = info.getValue() as Status;
        return <StatusBadge status={status} />;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 140,
      cell: (info) =>
        isMultiSelectActive ? null : (
          <TableActions
            onView={() => onView(info.row.original)}
            onEdit={onEdit ? () => onEdit(info.row.original) : undefined}
            onDelete={onDelete ? () => onDelete(info.row.original) : undefined}
          />
        ),
    },
  ];
};
