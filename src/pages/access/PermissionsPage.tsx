import React, { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

import { PageHeader, Select, WarningModal } from '../../components/common';
import { getAvailableApps } from '../../utils/authUtils';
import { useRoles } from '../../features/access/roles/hooks/useRoles';
import { RolePermissionsEditor } from '../../features/access/permissions/components/RolePermissionsEditor';

import styles from './PermissionsPage.module.scss';

import type { Role } from '../../features/access/roles/types';

/**
 * Pick a role, tick what it can do. The role already belongs to one app, so
 * there is no separate app picker; role names are prefixed with their app only
 * when the organisation has more than one.
 */
const PermissionsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedRoleId = searchParams.get('role') ?? '';
  const [isDirty, setIsDirty] = useState(false);
  const [pendingRoleId, setPendingRoleId] = useState<string | null>(null);

  const { roles, isLoading: isRolesLoading } = useRoles({ limit: 100 });
  const apps = useMemo(() => getAvailableApps(), []);

  const roleOptions = useMemo(() => {
    const appName = (id?: string) => apps.find((a) => a.id === id)?.name;
    return [
      { label: 'Select a role', value: '' },
      ...roles.map((role: Role) => ({
        label:
          apps.length > 1 && appName(role.app_id)
            ? `${role.name} · ${appName(role.app_id)}`
            : role.name,
        value: role.id,
      })),
    ];
  }, [roles, apps]);

  const selectedRole = useMemo(
    () => roles.find((r: Role) => r.id === selectedRoleId),
    [roles, selectedRoleId],
  );

  const selectRole = (id: string) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('role', id);
    else next.delete('role');
    setSearchParams(next, { replace: true });
    setIsDirty(false);
  };

  const handleRoleChange = (id: string) => {
    if (id === selectedRoleId) return;
    // Switching roles would throw away unsaved ticks, so ask first.
    if (isDirty) setPendingRoleId(id);
    else selectRole(id);
  };

  if (isRolesLoading) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={32} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Permissions" subtitle="Choose a role to see and change what it can do." />

      <div className={styles.permissionsContainer}>
        <div className={styles.filterSection}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Role</span>
            <div className={styles.select}>
              <Select
                options={roleOptions}
                value={selectedRoleId}
                onChange={(val) => handleRoleChange(String(val))}
              />
            </div>
          </div>
          {selectedRole && (
            <div className={styles.roleInfo}>
              {selectedRole.description && <span>{selectedRole.description}</span>}
              <Link to={`/access/roles?role=${selectedRole.id}&tab=members`}>
                See who has this role
              </Link>
            </div>
          )}
        </div>

        {!selectedRoleId ? (
          <div className={styles.emptyState}>Choose a role to see its permissions.</div>
        ) : (
          <RolePermissionsEditor
            key={selectedRoleId}
            roleId={selectedRoleId}
            isSystemRole={Boolean(selectedRole?.is_system_role)}
            onDirtyChange={setIsDirty}
          />
        )}
      </div>

      <WarningModal
        isOpen={pendingRoleId !== null}
        onClose={() => setPendingRoleId(null)}
        title="Discard unsaved changes?"
        description={`Your changes to ${selectedRole?.name ?? 'this role'} haven't been saved.`}
        actionLabel="Discard and switch"
        actionVariant="danger"
        onAction={() => {
          const id = pendingRoleId ?? '';
          setPendingRoleId(null);
          selectRole(id);
        }}
      />
    </div>
  );
};

export default PermissionsPage;
