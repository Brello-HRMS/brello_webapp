import React, { useState, useMemo } from 'react';
import { z } from 'zod';

import { Button, Dialog, Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { getAvailableApps } from '../../../../utils/authUtils';
import { zodErrorsToFieldMap } from '../../../../utils/validation';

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

  const [formData, setFormData] = useState<CreateRoleInput>({
    name: '',
    description: '',
    app_id: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [prevInitialData, setPrevInitialData] = useState<Role | null | undefined>(undefined);

  if (initialData !== prevInitialData) {
    setFormData({
      name: initialData?.name || '',
      description: initialData?.description || '',
      app_id: initialData?.app_id || appOptions[0]?.value || '',
    });
    setErrors({});
    setPrevInitialData(initialData);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = roleSchema.safeParse(formData);
    if (!parsed.success) {
      setErrors(zodErrorsToFieldMap(parsed.error));
      return;
    }
    try {
      await onSubmit(parsed.data);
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
      <Button type="submit" onClick={handleSubmit} isLoading={isLoading} style={{ flex: 1 }}>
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
        onSubmit={handleSubmit}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
      >
        <Select
          label="Select App"
          value={formData.app_id}
          onChange={(value) => {
            setFormData({ ...formData, app_id: value as string });
            if (errors.app_id) setErrors((prev) => ({ ...prev, app_id: '' }));
          }}
          options={appOptions}
          error={errors.app_id}
          required
        />
        <Input
          label="Role Name"
          placeholder="e.g., Finance Manager"
          required
          value={formData.name}
          onChange={(e) => {
            setFormData({ ...formData, name: e.target.value });
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          error={errors.name}
        />
        <TextArea
          label="Description"
          placeholder="Describe this role's purpose..."
          required
          rows={4}
          value={formData.description}
          onChange={(e) => {
            setFormData({ ...formData, description: e.target.value });
            if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
          }}
          error={errors.description}
        />
      </form>
    </Dialog>
  );
};
