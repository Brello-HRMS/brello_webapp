import React, { useMemo, useState } from 'react';

import { Button, Dialog, Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { useAddProjectTeam } from '../../hooks/useAddProjectTeam';

import styles from './AddProjectMemberDialog.module.scss';

import type { Project } from '../../types/projectType';

interface AddProjectMemberDialogProps {
  open: boolean;
  onClose: () => void;
  project: Project;
}

/** Add one person to a project's team (the rest of the team is kept as-is). */
export const AddProjectMemberDialog: React.FC<AddProjectMemberDialogProps> = ({
  open,
  onClose,
  project,
}) => {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState('');
  const [isLead, setIsLead] = useState(false);
  const { data: employeesResponse } = useEmployeesDropdown();
  const addTeam = useAddProjectTeam();

  const team = useMemo(() => project.team ?? [], [project.team]);
  const options = useMemo(() => {
    const assigned = new Set(team.map((m) => m.user_id));
    return (employeesResponse?.data ?? [])
      .filter((e) => !assigned.has(e.id))
      .map((e) => ({ label: e.name, value: e.id }));
  }, [employeesResponse, team]);

  const close = () => {
    setUserId('');
    setRole('');
    setIsLead(false);
    onClose();
  };

  const submit = () => {
    if (!userId) return;
    const members = team.map((m) => ({
      user_id: m.user_id,
      role: m.role,
      // Only one lead per project.
      is_lead: isLead ? false : m.is_lead,
    }));
    members.push({ user_id: userId, role: role.trim() || 'Member', is_lead: isLead });
    addTeam.mutate({ projectId: project.id, data: { members } }, { onSuccess: close });
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add member"
      maxWidth="420px"
      actions={
        <div className={styles.footer}>
          <Button variant="secondary" onClick={close} disabled={addTeam.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!userId}
            isLoading={addTeam.isPending}
          >
            Add member
          </Button>
        </div>
      }
    >
      <div className={styles.body}>
        <Select
          label="Employee"
          required
          options={options}
          value={userId}
          onChange={(val) => setUserId(String(val))}
          placeholder="Search employees"
        />
        <Input
          label="Role"
          placeholder="e.g. Developer (optional)"
          value={role}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRole(e.target.value)}
        />
        <label className={styles.checkbox}>
          <input type="checkbox" checked={isLead} onChange={(e) => setIsLead(e.target.checked)} />
          Make project lead
        </label>
      </div>
    </Dialog>
  );
};
