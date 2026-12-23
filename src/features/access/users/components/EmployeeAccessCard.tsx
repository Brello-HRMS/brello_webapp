import React, { useMemo, useState } from 'react';
import { KeyRound } from 'lucide-react';

import { Button } from '../../../../components/common';
import { useModuleAccess } from '../../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../../enum/modules';
import { useAccessUsers } from '../hooks/useAccessUsers';

import { AddUserDialog } from './AddUserDialog';
import styles from './EmployeeAccessCard.module.scss';

interface EmployeeAccessCardProps {
  employeeId: string;
  employeeName: string;
}

/**
 * Roles for one employee, with "Grant access" / "Edit access" — meant for the
 * employee profile so admins don't have to go to Access → Users.
 */
export const EmployeeAccessCard: React.FC<EmployeeAccessCardProps> = ({
  employeeId,
  employeeName,
}) => {
  const [open, setOpen] = useState(false);
  const { hasViewAccess, hasCreateAccess, hasEditAccess } = useModuleAccess(
    ModuleCode.ACCESS_USERS,
  );
  const { users, isLoading, assignRoles, updateRoles, isAssigning, isUpdating } = useAccessUsers({
    user_id: employeeId,
    limit: 100,
  });
  const accessUser = useMemo(
    () => users.find((u) => u.id === employeeId) ?? null,
    [users, employeeId],
  );

  if (!hasViewAccess) return null;
  const canChange = accessUser ? hasEditAccess : hasCreateAccess;

  return (
    <section className={styles.card} aria-label="Access">
      <div className={styles.header}>
        <h3>
          <KeyRound size={16} /> Access
        </h3>
        {canChange && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            {accessUser ? 'Edit access' : 'Grant access'}
          </Button>
        )}
      </div>
      {isLoading ? (
        <p className={styles.muted}>Loading…</p>
      ) : accessUser && accessUser.assignedRoles.length > 0 ? (
        <div className={styles.roles}>
          {accessUser.assignedRoles.map((r) => (
            <span key={r.mappingId} className={styles.chip}>
              {r.name}
            </span>
          ))}
        </div>
      ) : (
        <p className={styles.muted}>No roles yet — this person only has employee access.</p>
      )}

      <AddUserDialog
        open={open}
        onClose={() => setOpen(false)}
        initialData={accessUser}
        fixedEmployee={{ id: employeeId, name: employeeName }}
        isLoading={isAssigning || isUpdating}
        onSubmit={async ({ roleIds }) => {
          if (accessUser) await updateRoles({ user: accessUser, newRoleIds: roleIds });
          else await assignRoles({ userId: employeeId, roleIds });
        }}
      />
    </section>
  );
};
