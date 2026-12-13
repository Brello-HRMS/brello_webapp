import React, { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button, Dialog, Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { getAvailableApps } from '../../../../utils/authUtils';

import type { Role, CreateRoleInput } from '../types';

const roleSchema = z.object({
  app_id: z.string().trim().min(1, 'Application is required'),
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(100, 'Role name must be at most 100 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(500, 'Description must be at most 500 characters'),
});

interface RoleDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: CreateRoleInput) => Promise<void>;
  initialData?: Role | null;
  isLoading?: boolean;
}

export const RoleDrawer: React.FC<RoleDrawerProps> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  isLoading,
}) => {
  const availableApps = getAvailableApps();
  const appOptions = useMemo(
    () =>
      availableApps.map((app) => ({
        value: app.id,
        label: app.name,
      })),
    [availableApps],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateRoleInput>({
    resolver: zodResolver(roleSchema) as never,
    defaultValues: {
      name: '',
      description: '',
      app_id: appOptions[0]?.value || '',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: initialData?.name || '',
        description: initialData?.description || '',
        app_id: initialData?.app_id || appOptions[0]?.value || '',
      });
    }
  }, [open, initialData, appOptions, reset]);

  const handleFormSubmit = async (data: CreateRoleInput) => {
    try {
      await onSubmit(data);
      onClose();
    } catch {
      // Mutation hook displays the error toast; keep drawer open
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
      >
        Save
      </Button>
    </>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit Role' : 'Create Role'}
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
          name="app_id"
          control={control}
          render={({ field }) => (
            <Select
              label="Select App"
              value={field.value}
              onChange={(value) => field.onChange(String(value))}
              options={appOptions}
              error={errors.app_id?.message}
              required
            />
          )}
        />
        <Input
          label="Role Name"
          placeholder="e.g., Finance Manager"
          required
          {...register('name')}
          error={errors.name?.message}
        />
        <TextArea
          label="Description"
          placeholder="Describe this role's purpose..."
          required
          rows={4}
          {...register('description')}
          error={errors.description?.message}
        />
      </form>
    </Dialog>
  );
};
