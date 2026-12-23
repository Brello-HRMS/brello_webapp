import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Loader2, Save, X } from 'lucide-react';

import { Button, Checkbox } from '../../../../components/common';
import { useRolePermissionsQuery, useUpdateRolePermissionsMutation } from '../hooks/usePermissions';

import styles from './RolePermissionsEditor.module.scss';

export interface RolePermission {
  id: string;
  name: string;
  category: string;
  checked: boolean;
  appId?: string;
  moduleId: string;
  actionId: string;
}

const EMPTY: RolePermission[] = [];

interface RolePermissionsEditorProps {
  roleId: string;
  isSystemRole?: boolean;
  /** Told whenever there are (or stop being) unsaved changes. */
  onDirtyChange?: (dirty: boolean) => void;
}

/** Checklist of a role's permissions, grouped by module, with one Save. */
export const RolePermissionsEditor: React.FC<RolePermissionsEditorProps> = ({
  roleId,
  isSystemRole = false,
  onDirtyChange,
}) => {
  const { data: serverPermissions = EMPTY, isPending } = useRolePermissionsQuery(roleId);
  const { mutate: updatePermissions, isPending: isUpdating } = useUpdateRolePermissionsMutation();
  const [permissions, setPermissions] = useState<RolePermission[]>(EMPTY);

  // Reset local edits whenever fresh server data (or another role) arrives.
  const [prevServer, setPrevServer] = useState<RolePermission[]>(EMPTY);
  if (serverPermissions !== prevServer) {
    setPrevServer(serverPermissions);
    setPermissions(serverPermissions);
  }

  const isDirty = useMemo(
    () => JSON.stringify(permissions) !== JSON.stringify(serverPermissions),
    [permissions, serverPermissions],
  );
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const grouped = useMemo(() => {
    const groups: Record<string, RolePermission[]> = {};
    permissions.forEach((p) => {
      (groups[p.category] ??= []).push(p);
    });
    return groups;
  }, [permissions]);

  const setCategory = (category: string, checked: boolean) => {
    if (isSystemRole) return;
    setPermissions((prev) => prev.map((p) => (p.category === category ? { ...p, checked } : p)));
  };

  const toggle = (id: string) => {
    if (isSystemRole) return;
    setPermissions((prev) => prev.map((p) => (p.id === id ? { ...p, checked: !p.checked } : p)));
  };

  const save = () => {
    if (isSystemRole) return;
    updatePermissions({
      roleId,
      permissions: permissions.map((p) => ({
        module_id: p.moduleId,
        action_id: p.actionId,
        checked: p.checked,
      })),
    });
  };

  if (isPending) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={28} />
      </div>
    );
  }

  if (permissions.length === 0) {
    return (
      <div className={styles.emptyState}>
        No permissions are available for this role&apos;s app on your current plan.
      </div>
    );
  }

  const checkedCount = permissions.filter((p) => p.checked).length;

  return (
    <div className={styles.permissionsContainer}>
      {isSystemRole ? (
        <div className={styles.systemRoleWarning}>
          <AlertCircle size={16} />
          This is a built-in role. Its permissions can&apos;t be changed.
        </div>
      ) : (
        <div className={styles.editorToolbar}>
          <span className={isDirty ? styles.dirtyNote : styles.summary}>
            {isDirty
              ? 'You have unsaved changes'
              : `${checkedCount} of ${permissions.length} permissions allowed`}
          </span>
          <Button onClick={save} disabled={!isDirty || isUpdating} isLoading={isUpdating}>
            <Save size={16} /> Save permissions
          </Button>
        </div>
      )}

      <div className={styles.permissionGroups}>
        {Object.entries(grouped).map(([category, perms]) => {
          const on = perms.filter((p) => p.checked).length;
          return (
            <div key={category} className={styles.groupCard}>
              <div className={styles.groupHeader}>
                <div className={styles.groupInfo}>
                  <h3>{category}</h3>
                  {on > 0 && on < perms.length && (
                    <span className={styles.partialBadge}>Partial</span>
                  )}
                </div>
                {!isSystemRole && (
                  <div className={styles.groupActions}>
                    <button
                      type="button"
                      className={`${styles.actionButton} ${styles.allowAll}`}
                      onClick={() => setCategory(category, true)}
                    >
                      <Check size={16} /> Allow all
                    </button>
                    <button
                      type="button"
                      className={`${styles.actionButton} ${styles.revokeAll}`}
                      onClick={() => setCategory(category, false)}
                    >
                      <X size={16} /> Revoke all
                    </button>
                  </div>
                )}
              </div>
              <div className={styles.groupBody}>
                {perms.map((perm) => (
                  <div
                    key={perm.id}
                    className={`${styles.permissionCard} ${perm.checked ? styles.checked : ''} ${
                      isSystemRole ? styles.disabled : ''
                    }`}
                  >
                    <Checkbox
                      checked={perm.checked}
                      onChange={() => toggle(perm.id)}
                      className={styles.cardCheckbox}
                      disabled={isSystemRole}
                      label={<span className={styles.permissionLabel}>{perm.name}</span>}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
