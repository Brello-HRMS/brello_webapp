import React, { useState, useMemo, useCallback } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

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
import { useRoles } from '../../features/access/roles/hooks/useRoles';
import { rolesColumns } from '../../features/access/roles/components/rolesColumns';
import { RoleDrawer, type RoleDrawerTab } from '../../features/access/roles/components/RoleDrawer';
import { getAvailableApps } from '../../utils/authUtils';

import styles from './RolesPage.module.scss';

import type { Role, CreateRoleInput } from '../../features/access/roles/types';

const RolesPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [selectedSort, setSelectedSort] = useState<string>('createdAt_DESC');

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [drawerTab, setDrawerTab] = useState<RoleDrawerTab>('details');
  const [searchParams, setSearchParams] = useSearchParams();
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);
  const [isDeletingRole, setIsDeletingRole] = useState(false);

  const { hasEditAccess, hasDeleteAccess } = useModuleAccess(ModuleCode.ACCESS_ROLES);

  const availableApps = getAvailableApps();
  const filterOptions = [
    { label: 'All apps', value: '' },
    ...availableApps.map((app) => ({ label: app.name, value: app.id })),
  ];

  const sortOptions = [
    { label: 'Name (A-Z)', value: 'name_ASC' },
    { label: 'Name (Z-A)', value: 'name_DESC' },
    { label: 'Newest first', value: 'createdAt_DESC' },
    { label: 'Oldest first', value: 'createdAt_ASC' },
  ];

  const { roles, isLoading, createRole, updateRole, deleteRole, isCreating, isUpdating } = useRoles(
    {
      search: debouncedSearchQuery || undefined,
      app_id: selectedAppId || undefined,
      sort: selectedSort || undefined,
      limit: 100,
    },
  );

  const openRole = useCallback((role: Role, tab: RoleDrawerTab = 'details') => {
    setSelectedRole(role);
    setDrawerTab(tab);
    setIsDrawerOpen(true);
  }, []);
  const handleEdit = useCallback((role: Role) => openRole(role, 'details'), [openRole]);

  // Deep link: /access/roles?role=<id>&tab=permissions (used by the old Permissions page).
  const linkedRoleId = searchParams.get('role');
  React.useEffect(() => {
    if (!linkedRoleId) return;
    const match = roles.find((r: Role) => r.id === linkedRoleId);
    if (!match) return;
    const tab = searchParams.get('tab');
    openRole(match, tab === 'permissions' || tab === 'members' ? tab : 'details');
    const next = new URLSearchParams(searchParams);
    next.delete('role');
    next.delete('tab');
    setSearchParams(next, { replace: true });
  }, [linkedRoleId, roles, searchParams, setSearchParams, openRole]);

  const handleDelete = useCallback((role: Role) => {
    setRoleToDelete(role);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!roleToDelete) return;
    try {
      setIsDeletingRole(true);
      await deleteRole(roleToDelete.id);
      setRoleToDelete(null);
    } finally {
      setIsDeletingRole(false);
    }
  }, [deleteRole, roleToDelete]);

  // Only wire callbacks when the user has the matching permission so
  // TableActions hides the button entirely when access is absent.
  const columns = useMemo(
    () =>
      rolesColumns({
        onEdit: hasEditAccess ? handleEdit : undefined,
        onDelete: hasDeleteAccess ? handleDelete : undefined,
      }),
    [handleEdit, handleDelete, hasEditAccess, hasDeleteAccess],
  );

  const handleCreateNew = () => {
    setSelectedRole(null);
    setDrawerTab('details');
    setIsDrawerOpen(true);
  };

  const handleDrawerSubmit = async (data: CreateRoleInput): Promise<Role | void> => {
    if (selectedRole) {
      await updateRole({ id: selectedRole.id, data });
      return;
    }
    const res = (await createRole(data)) as { data?: Role } & Partial<Role>;
    const created = res?.data?.id ? res.data : res?.id ? (res as Role) : undefined;
    return created ? { ...data, ...created } : undefined;
  };

  return (
    <div>
      <PageHeader
        title="Roles"
        subtitle="A role is a set of permissions. Open a role to change what it can do and who has it."
        actions={
          <PermissionGate module={ModuleCode.ACCESS_ROLES} action={ActionCode.CREATE}>
            <Button onClick={handleCreateNew}>
              <Plus size={16} /> New role
            </Button>
          </PermissionGate>
        }
      />

      <ListControls
        searchPlaceholder="Search roles..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showFilters={true}
        filterOptions={filterOptions}
        selectedFilter={selectedAppId}
        onFilterChange={setSelectedAppId}
        filterTitle="Filter by app"
        showSort={true}
        sortOptions={sortOptions}
        selectedSort={selectedSort}
        onSortChange={setSelectedSort}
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
            data={roles}
            rowIdField="id"
            onRowClick={(role) => openRole(role)}
            emptyMessage={
              debouncedSearchQuery || selectedAppId
                ? 'No roles match these filters.'
                : 'No roles yet. Create one to start giving people access.'
            }
          />
        )}
      </div>

      <RoleDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSubmit={handleDrawerSubmit}
        initialData={selectedRole}
        initialTab={drawerTab}
        isLoading={isCreating || isUpdating}
        canEdit={hasEditAccess || !selectedRole}
      />

      <WarningModal
        isOpen={Boolean(roleToDelete)}
        onClose={() => setRoleToDelete(null)}
        title="Delete role?"
        description={
          roleToDelete
            ? `"${roleToDelete.name}" will be deleted and everyone with it will lose its access. This can't be undone.`
            : ''
        }
        actionLabel="Delete"
        actionVariant="danger"
        onAction={handleConfirmDelete}
        isActionLoading={isDeletingRole}
      />
    </div>
  );
};

export default RolesPage;
