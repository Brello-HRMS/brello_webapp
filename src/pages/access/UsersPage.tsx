import React, { useState, useMemo, useCallback } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';

import {
  Button,
  PageHeader,
  DataTable,
  ListControls,
  PermissionGate,
  WarningModal,
} from '../../components/common';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode, ActionCode } from '../../enum/modules';
import { useAccessUsers } from '../../features/access/users/hooks/useAccessUsers';
import { accessUsersColumns } from '../../features/access/users/components/accessUsersColumns';
import { AddUserDialog } from '../../features/access/users/components/AddUserDialog';
import { useRoles } from '../../hooks/useRoles';

import styles from './UsersPage.module.scss';

import type { Role } from '../../features/access/roles/types';
import type { PaginationState } from '@tanstack/react-table';
import type { AccessUser } from '../../features/access/users/types';

const UsersPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AccessUser | null>(null);
  const [userToRemove, setUserToRemove] = useState<AccessUser | null>(null);
  const [sortValue, setSortValue] = useState('urm.created_at:DESC');
  const [selectedRole, setSelectedRole] = useState('');

  const { hasEditAccess, hasDeleteAccess } = useModuleAccess(ModuleCode.ACCESS_USERS);

  const { data: roles } = useRoles({ limit: 100 });

  const roleOptions = useMemo(() => {
    let list: Role[] = [];
    if (Array.isArray(roles?.data?.data)) {
      list = roles.data.data;
    } else if (Array.isArray(roles?.data)) {
      list = roles.data as unknown as Role[];
    }
    return list.map((r) => ({ label: r.name, value: r.id }));
  }, [roles]);

  const sortOptions = [
    { label: 'Recently added', value: 'urm.created_at:DESC' },
    { label: 'Oldest first', value: 'urm.created_at:ASC' },
    { label: 'Name (A-Z)', value: 'user.first_name:ASC' },
    { label: 'Name (Z-A)', value: 'user.first_name:DESC' },
  ];

  const params = useMemo(() => {
    const [sort_by, sort_order] = sortValue.split(':');
    return {
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearchQuery,
      role_id: selectedRole || undefined,
      sort_by,
      sort_order: sort_order as 'ASC' | 'DESC',
    };
  }, [pagination, debouncedSearchQuery, sortValue, selectedRole]);

  const {
    users,
    meta,
    isLoading,
    assignRoles,
    updateRoles,
    removeUser,
    isAssigning,
    isUpdating,
    isRemoving,
  } = useAccessUsers(params);

  const handleEdit = useCallback((user: AccessUser) => {
    setSelectedUser(user);
    setIsDialogOpen(true);
  }, []);

  const handleDelete = useCallback((user: AccessUser) => {
    setUserToRemove(user);
  }, []);

  const handleConfirmRemove = useCallback(async () => {
    if (!userToRemove) return;
    await removeUser(userToRemove);
    setUserToRemove(null);
  }, [removeUser, userToRemove]);

  // Pass callbacks only when the user has the matching permission so
  // TableActions hides the button entirely when access is absent.
  const columns = useMemo(
    () =>
      accessUsersColumns({
        onEdit: hasEditAccess ? handleEdit : undefined,
        onDelete: hasDeleteAccess ? handleDelete : undefined,
      }),
    [handleEdit, handleDelete, hasEditAccess, hasDeleteAccess],
  );

  const handleAddNew = () => {
    setSelectedUser(null);
    setIsDialogOpen(true);
  };

  const handleDialogSubmit = async ({ userId, roleIds }: { userId: string; roleIds: string[] }) => {
    if (selectedUser) {
      await updateRoles({ user: selectedUser, newRoleIds: roleIds });
    } else {
      await assignRoles({ userId, roleIds });
    }
  };

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Employees who have been given a role. Click someone to change their roles."
        actions={
          <PermissionGate module={ModuleCode.ACCESS_USERS} action={ActionCode.CREATE}>
            <Button onClick={handleAddNew}>
              <KeyRound size={16} /> Grant access
            </Button>
          </PermissionGate>
        }
      />

      <ListControls
        searchPlaceholder="Search employee name or ID..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showFilters={true}
        filterOptions={roleOptions}
        selectedFilter={selectedRole}
        onFilterChange={setSelectedRole}
        filterTitle="Filter by role"
        showSort={true}
        sortOptions={sortOptions}
        selectedSort={sortValue}
        onSortChange={setSortValue}
        showViewSwitcher={false}
      />

      <div className={styles.tableContainer}>
        {isLoading ? (
          <div className={styles.loader}>
            <Loader2 className={styles.spin} size={28} />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={users}
            rowIdField="id"
            onRowClick={hasEditAccess ? handleEdit : undefined}
            emptyMessage={
              debouncedSearchQuery || selectedRole
                ? 'No one matches these filters.'
                : 'No one has been given access yet. Use "Grant access" to add someone.'
            }
            manualPagination
            pagination={pagination}
            onPaginationChange={setPagination}
            pageCount={meta?.totalPages || 0}
          />
        )}
      </div>

      <AddUserDialog
        open={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSubmit={handleDialogSubmit}
        initialData={selectedUser}
        isLoading={isAssigning || isUpdating}
      />

      <WarningModal
        isOpen={Boolean(userToRemove)}
        onClose={() => setUserToRemove(null)}
        title="Remove access?"
        description={
          userToRemove
            ? `${`${userToRemove.firstName} ${userToRemove.lastName}`.trim()} will lose all their roles (${userToRemove.assignedRoles
                .map((r) => r.name)
                .join(', ')}).`
            : ''
        }
        actionLabel="Remove"
        actionVariant="danger"
        onAction={handleConfirmRemove}
        isActionLoading={isRemoving}
      />
    </div>
  );
};

export default UsersPage;
