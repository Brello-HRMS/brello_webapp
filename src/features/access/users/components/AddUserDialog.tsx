import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button, Dialog, Select } from '../../../../components/common';
import { MultiSelect } from '../../../../components/common/MultiSelect/MultiSelect';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { useRoles } from '../../roles/hooks/useRoles';

import styles from './AddUserDialog.module.scss';

import type { AccessUser } from '../types';
import type { Role } from '../../roles/types';

const addUserSchema = z.object({
  userId: z.string().trim().min(1, 'Employee is required'),
  roleIds: z.array(z.union([z.string(), z.number()])).min(1, 'Select at least one role'),
});

type AddUserFormValues = z.infer<typeof addUserSchema>;

interface AddUserDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { userId: string; roleIds: string[] }) => Promise<void>;
  initialData?: AccessUser | null;
  isLoading?: boolean;
  /** Fix the employee (e.g. when opened from an employee's profile). */
  fixedEmployee?: { id: string; name: string };
}

export const AddUserDialog: React.FC<AddUserDialogProps> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  isLoading,
  fixedEmployee,
}) => {
  const { data: employeesResponse } = useEmployeesDropdown();
  const { roles } = useRoles({ limit: 100 });

  const { control, handleSubmit, reset, watch } = useForm<AddUserFormValues>({
    resolver: zodResolver(addUserSchema),
    defaultValues: { userId: '', roleIds: [] },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const userId = watch('userId');
  const roleIds = watch('roleIds');

  useEffect(() => {
    if (open) {
      if (initialData) {
        reset({
          userId: initialData.id,
          roleIds: initialData.assignedRoles.map((r) => r.id),
        });
      } else {
        reset({ userId: fixedEmployee?.id ?? '', roleIds: [] });
      }
    }
  }, [open, initialData, reset, fixedEmployee?.id]);

  const employeeOptions = fixedEmployee
    ? [{ value: fixedEmployee.id, label: fixedEmployee.name }]
    : (employeesResponse?.data || []).map((emp) => ({ value: emp.id, label: emp.name }));

  const roleList: Role[] = Array.isArray(roles)
    ? roles
    : ((roles as { data?: Role[] })?.data ?? []);
  const roleOptions = roleList.map((role) => ({ value: role.id, label: role.name }));
  const selectedRoles = roleList.filter((r) => roleIds.includes(r.id));

  const handleFormSubmit = async (data: AddUserFormValues) => {
    try {
      await onSubmit({ userId: data.userId, roleIds: data.roleIds as string[] });
      onClose();
    } catch {
      // Error toast is handled by mutation hook
    }
  };

  const actions = (
    <>
      <Button variant="secondary" onClick={onClose} disabled={isLoading} className={styles.action}>
        Cancel
      </Button>
      <Button
        type="submit"
        onClick={handleSubmit(handleFormSubmit)}
        isLoading={isLoading}
        className={styles.action}
        disabled={!userId || roleIds.length === 0}
      >
        {initialData ? 'Save' : 'Grant access'}
      </Button>
    </>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit access' : 'Grant access'}
      position="right"
      maxWidth="440px"
      actions={actions}
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className={styles.form}>
        <Controller
          name="userId"
          control={control}
          render={({ field }) => (
            <Select
              label="Employee"
              placeholder="Search employees"
              required
              options={employeeOptions}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              disabled={!!initialData || !!fixedEmployee}
            />
          )}
        />
        <Controller
          name="roleIds"
          control={control}
          render={({ field }) => (
            <MultiSelect
              label="Roles"
              placeholder="Search roles"
              required
              options={roleOptions}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {selectedRoles.length > 0 && (
          <ul className={styles.roleSummary} aria-label="What these roles allow">
            {selectedRoles.map((r) => (
              <li key={r.id}>
                <strong>{r.name}</strong>
                <span>{r.description || 'No description yet.'}</span>
              </li>
            ))}
          </ul>
        )}
      </form>
    </Dialog>
  );
};
