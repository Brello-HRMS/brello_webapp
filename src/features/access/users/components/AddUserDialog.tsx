import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button, Dialog, Select } from '../../../../components/common';
import { MultiSelect } from '../../../../components/common/MultiSelect/MultiSelect';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { useRoles } from '../../roles/hooks/useRoles';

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
}

export const AddUserDialog: React.FC<AddUserDialogProps> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  isLoading,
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
        reset({ userId: '', roleIds: [] });
      }
    }
  }, [open, initialData, reset]);

  const employeeOptions = (employeesResponse?.data || []).map((emp) => ({
    value: emp.id,
    label: emp.name,
  }));

  const roleList: Role[] = Array.isArray(roles)
    ? roles
    : ((roles as { data?: Role[] })?.data ?? []);
  const roleOptions = roleList.map((role) => ({ value: role.id, label: role.name }));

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
      <Button variant="secondary" onClick={onClose} disabled={isLoading} style={{ flex: 1 }}>
        Cancel
      </Button>
      <Button
        type="submit"
        onClick={handleSubmit(handleFormSubmit)}
        isLoading={isLoading}
        style={{ flex: 1 }}
        disabled={!userId || roleIds.length === 0}
      >
        Save
      </Button>
    </>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit User' : 'Add User'}
      position="right"
      maxWidth="440px"
      actions={actions}
    >
      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
      >
        <Controller
          name="userId"
          control={control}
          render={({ field }) => (
            <Select
              label="Employee"
              placeholder="Select Employee"
              required
              options={employeeOptions}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              disabled={!!initialData}
            />
          )}
        />
        <Controller
          name="roleIds"
          control={control}
          render={({ field }) => (
            <MultiSelect
              label="Assign Roles"
              placeholder="Select Roles"
              required
              options={roleOptions}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </form>
    </Dialog>
  );
};
