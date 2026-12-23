import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, UserMinus, UserPlus } from 'lucide-react';

import { Button } from '../../../../components/common';
import { MultiSelect } from '../../../../components/common/MultiSelect/MultiSelect';
import {
  createUserRoleMap,
  deleteUserRoleMap,
  getUserRoleMaps,
  type UserRoleMapItem,
} from '../../../../api/accessUsers';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { getOrganizationId } from '../../../../utils/authUtils';
import { showToast } from '../../../ToastFeature/ShowToast';

import styles from './RoleMembers.module.scss';

interface RoleMembersProps {
  roleId: string;
  roleName: string;
  canEdit?: boolean;
}

/** People who have a role: add several at once, remove with Undo. */
export const RoleMembers: React.FC<RoleMembersProps> = ({ roleId, roleName, canEdit = true }) => {
  const queryClient = useQueryClient();
  const organizationId = getOrganizationId();
  const [toAdd, setToAdd] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['user-role-maps', { role_id: roleId, limit: 100 }],
    queryFn: () => getUserRoleMaps({ role_id: roleId, limit: 100 }),
    enabled: !!roleId,
  });
  const { data: employeesResponse } = useEmployeesDropdown({ enabled: canEdit });

  const members: UserRoleMapItem[] = useMemo(() => {
    const raw = data?.data as unknown;
    const list = Array.isArray((raw as { data?: unknown })?.data)
      ? (raw as { data: UserRoleMapItem[] }).data
      : Array.isArray(raw)
        ? (raw as UserRoleMapItem[])
        : [];
    return list.filter((m) => m.role_id === roleId);
  }, [data, roleId]);

  const options = useMemo(() => {
    const has = new Set(members.map((m) => m.user_id));
    return (employeesResponse?.data ?? [])
      .filter((e) => !has.has(e.id))
      .map((e) => ({ value: e.id, label: e.name }));
  }, [employeesResponse, members]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['user-role-maps'] });

  const add = async () => {
    if (!organizationId || toAdd.length === 0) return;
    setIsAdding(true);
    const results = await Promise.allSettled(
      toAdd.map((user_id) =>
        createUserRoleMap({ user_id, role_id: roleId, organization_id: organizationId }),
      ),
    );
    setIsAdding(false);
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.length - ok;
    setToAdd([]);
    void refresh();
    showToast(
      failed === 0
        ? `Added ${ok} ${ok === 1 ? 'person' : 'people'} to ${roleName}`
        : `Added ${ok} of ${results.length}. ${failed} could not be added.`,
      failed === 0 ? 'success' : 'warning',
    );
  };

  const remove = async (member: UserRoleMapItem) => {
    const name = `${member.user?.first_name ?? ''} ${member.user?.last_name ?? ''}`.trim();
    try {
      await deleteUserRoleMap(member.id);
      void refresh();
      showToast(`${name || 'Member'} removed from ${roleName}`, 'success', {
        label: 'Undo',
        onClick: () => {
          if (!organizationId) return;
          void createUserRoleMap({
            user_id: member.user_id,
            role_id: roleId,
            organization_id: organizationId,
          }).then(refresh);
        },
      });
    } catch (err) {
      showToast((err as { message?: string })?.message || 'Could not remove member', 'error');
    }
  };

  return (
    <div className={styles.container}>
      {canEdit && (
        <div className={styles.addRow}>
          <div className={styles.picker}>
            <MultiSelect
              label="Add people"
              placeholder="Search employees"
              options={options}
              value={toAdd}
              onChange={(ids) => setToAdd(ids.map(String))}
            />
          </div>
          <Button onClick={add} disabled={toAdd.length === 0 || isAdding} isLoading={isAdding}>
            <UserPlus size={16} /> Add
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className={styles.state}>
          <Loader2 className={styles.spin} size={20} />
        </div>
      ) : members.length === 0 ? (
        <div className={styles.state}>No one has this role yet.</div>
      ) : (
        <ul className={styles.list}>
          {members.map((m) => (
            <li key={m.id} className={styles.item}>
              <div className={styles.person}>
                <span className={styles.name}>
                  {`${m.user?.first_name ?? ''} ${m.user?.last_name ?? ''}`.trim() || 'Unknown'}
                </span>
                <span className={styles.meta}>
                  {[m.user?.email, m.user?.department?.name].filter(Boolean).join(' · ')}
                </span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => remove(m)}
                  aria-label={`Remove ${m.user?.first_name ?? 'member'} from ${roleName}`}
                  title="Remove from role"
                >
                  <UserMinus size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
