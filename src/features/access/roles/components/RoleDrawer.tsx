import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button, Dialog, Select, WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { getAvailableApps } from '../../../../utils/authUtils';
import { RolePermissionsEditor } from '../../permissions/components/RolePermissionsEditor';

import { RoleMembers } from './RoleMembers';
import styles from './RoleDrawer.module.scss';

import type { Role, CreateRoleInput } from '../types';

const roleSchema = z.object({
  app_id: z.string().trim().min(1, 'App is required'),
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(100, 'Role name must be at most 100 characters'),
  description: z.string().trim().max(500, 'Description must be at most 500 characters'),
});

export type RoleDrawerTab = 'details' | 'permissions' | 'members';

interface RoleDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Create or update; for create, resolve with the new role so its permissions open next. */
  onSubmit: (data: CreateRoleInput) => Promise<Role | void>;
  initialData?: Role | null;
  initialTab?: RoleDrawerTab;
  isLoading?: boolean;
  canEdit?: boolean;
}

/**
 * One place for a role: Details · Permissions · Members. Creating a role takes
 * you straight to its permissions.
 */
export const RoleDrawer: React.FC<RoleDrawerProps> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  initialTab = 'details',
  isLoading,
  canEdit = true,
}) => {
  // getAvailableApps() parses a cookie into a new array on every call, so read
  // it once per mount; otherwise the reset effect below would run every render.
  const appOptions = useMemo(
    () => getAvailableApps().map((app) => ({ value: app.id, label: app.name })),
    [],
  );

  const [role, setRole] = useState<Role | null>(initialData ?? null);
  const [tab, setTab] = useState<RoleDrawerTab>(initialData ? initialTab : 'details');
  const [permissionsDirty, setPermissionsDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<null | (() => void)>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateRoleInput>({
    resolver: zodResolver(roleSchema) as never,
    defaultValues: { name: '', description: '', app_id: appOptions[0]?.value || '' },
  });

  // Reset local state whenever the drawer opens (adjusting state during render,
  // not in an effect, so there's no extra render pass).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setRole(initialData ?? null);
      setTab(initialData ? initialTab : 'details');
      setPermissionsDirty(false);
    }
  }

  useEffect(() => {
    if (open) {
      reset({
        name: initialData?.name || '',
        description: initialData?.description || '',
        app_id: initialData?.app_id || appOptions[0]?.value || '',
      });
    }
  }, [open, initialData, initialTab, appOptions, reset]);

  /** Run `next`, but ask first if permission edits would be lost. */
  const guard = useCallback(
    (next: () => void) => {
      if (permissionsDirty) setPendingLeave(() => next);
      else next();
    },
    [permissionsDirty],
  );

  const handleFormSubmit = async (data: CreateRoleInput) => {
    try {
      const saved = await onSubmit({ ...data, description: data.description?.trim() ?? '' });
      if (!role && saved && saved.id) {
        // New role: continue to its permissions.
        setRole(saved);
        setTab('permissions');
        return;
      }
      if (role) setRole({ ...role, ...data });
      if (!role) onClose();
    } catch {
      // Mutation hook displays the error toast; keep drawer open
    }
  };

  const isNew = !role;
  const isSystemRole = Boolean(role?.is_system_role);

  const detailsActions = (
    <>
      <Button
        variant="secondary"
        onClick={() => guard(onClose)}
        disabled={isLoading}
        className={styles.action}
      >
        {isNew ? 'Cancel' : 'Close'}
      </Button>
      {canEdit && !isSystemRole && (
        <Button
          type="submit"
          onClick={handleSubmit(handleFormSubmit)}
          isLoading={isLoading}
          className={styles.action}
        >
          {isNew ? 'Create and set permissions' : 'Save details'}
        </Button>
      )}
    </>
  );

  const closeOnlyActions = (
    <Button variant="secondary" onClick={() => guard(onClose)} className={styles.action}>
      Done
    </Button>
  );

  return (
    <>
      <Dialog
        open={open}
        onClose={() => guard(onClose)}
        title={isNew ? 'New role' : role?.name || 'Role'}
        position="right"
        maxWidth={isNew ? '440px' : '720px'}
        actions={tab === 'details' ? detailsActions : closeOnlyActions}
      >
        {!isNew && (
          <div className={styles.tabs} role="tablist">
            {(['details', 'permissions', 'members'] as RoleDrawerTab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={`${styles.tab} ${tab === t ? styles.activeTab : ''}`}
                onClick={() => (t === tab ? undefined : guard(() => setTab(t)))}
              >
                {t === 'details' ? 'Details' : t === 'permissions' ? 'Permissions' : 'Members'}
              </button>
            ))}
          </div>
        )}

        {tab === 'details' && (
          <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className={styles.form}>
            {appOptions.length > 1 && (
              <Controller
                name="app_id"
                control={control}
                render={({ field }) => (
                  <Select
                    label="App"
                    value={field.value}
                    onChange={(value) => field.onChange(String(value))}
                    options={appOptions}
                    error={errors.app_id?.message}
                    required
                    disabled={!isNew}
                  />
                )}
              />
            )}
            <Input
              label="Role name"
              placeholder="e.g. Finance manager"
              required
              disabled={!canEdit || isSystemRole}
              {...register('name')}
              error={errors.name?.message}
            />
            <TextArea
              label="Description (optional)"
              placeholder="What can people with this role do?"
              rows={3}
              disabled={!canEdit || isSystemRole}
              {...register('description')}
              error={errors.description?.message}
            />
          </form>
        )}

        {tab === 'permissions' && role && (
          <RolePermissionsEditor
            roleId={role.id}
            isSystemRole={isSystemRole || !canEdit}
            onDirtyChange={setPermissionsDirty}
          />
        )}

        {tab === 'members' && role && (
          <RoleMembers roleId={role.id} roleName={role.name} canEdit={canEdit} />
        )}
      </Dialog>

      <WarningModal
        isOpen={pendingLeave !== null}
        onClose={() => setPendingLeave(null)}
        title="Discard permission changes?"
        description="You changed this role's permissions but haven't saved them."
        actionLabel="Discard changes"
        actionVariant="danger"
        onAction={() => {
          const next = pendingLeave;
          setPendingLeave(null);
          setPermissionsDirty(false);
          next?.();
        }}
      />
    </>
  );
};
