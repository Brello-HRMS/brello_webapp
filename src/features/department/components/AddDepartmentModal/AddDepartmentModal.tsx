import React, { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { useCreateDepartment } from '../../hooks/useCreateDepartment';
import { useUpdateDepartment } from '../../hooks/useUpdateDepartment';
import { Status } from '../../../../types/common';
import { generateCode } from '../../utils/generateCode';
import { DEFAULT_DEPARTMENT_ICON, DEPARTMENT_ICON_IDS, DepartmentIcon } from '../departmentIcons';

import styles from './AddDepartmentModal.module.scss';

import type { Department } from '../../types/departmentType';
import type { MasterFormModalProps } from '../MasterList/masterListTypes';

const departmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Department name is required')
    .max(100, 'Department name must be at most 100 characters'),
  code: z
    .string()
    .trim()
    .min(1, 'Department code is required')
    .max(20, 'Department code must be at most 20 characters'),
  description: z.string().trim().max(500, 'Description must be at most 500 characters').optional(),
  icon: z.string(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

const emptyValues: DepartmentFormValues = {
  name: '',
  code: '',
  description: '',
  icon: DEFAULT_DEPARTMENT_ICON,
};

/**
 * Add or edit a department. Only the name is needed: the code is suggested
 * from it and the icon has a default. Status changes go through Activate /
 * Deactivate on the list, not this form.
 */
export const AddDepartmentModal: React.FC<MasterFormModalProps<Department>> = ({
  open,
  onClose,
  item: department,
}) => {
  const { mutate: createDept, isPending: isCreating } = useCreateDepartment();
  const { mutate: updateDept, isPending: isUpdating } = useUpdateDepartment();

  const isPending = isCreating || isUpdating;
  const isEdit = !!department;
  // Once the user types a code themselves, stop suggesting one
  const codeTouched = useRef(isEdit);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: emptyValues,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedIcon = watch('icon');

  useEffect(() => {
    if (!open) return;
    codeTouched.current = !!department;
    reset(
      department
        ? {
            name: department.name,
            code: department.code,
            description: department.description || '',
            icon: department.icon || DEFAULT_DEPARTMENT_ICON,
          }
        : emptyValues,
    );
  }, [open, department, reset]);

  const nameField = register('name');

  const onSubmit = (data: DepartmentFormValues) => {
    const payload = {
      name: data.name,
      code: data.code.toUpperCase(),
      description: data.description ?? '',
      icon: data.icon || DEFAULT_DEPARTMENT_ICON,
    };

    if (isEdit && department) {
      updateDept({ id: department.id, params: payload }, { onSuccess: onClose });
    } else {
      createDept({ ...payload, status: Status.ACTIVE }, { onSuccess: onClose });
    }
  };

  const actions = (
    <div className={styles.actions}>
      <Button
        variant="secondary"
        onClick={onClose}
        type="button"
        className={styles.cancelAction}
        disabled={isPending}
      >
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleSubmit(onSubmit)}
        type="submit"
        className={styles.saveAction}
        isLoading={isPending}
        disabled={isPending}
      >
        {isEdit ? 'Save changes' : 'Add department'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={isEdit ? 'Edit department' : 'Add department'}
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="500px"
      position="right"
    >
      <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.formGroup}>
          <Input
            label="Department name"
            required
            placeholder="e.g. Finance"
            autoFocus
            {...nameField}
            onChange={(e) => {
              void nameField.onChange(e);
              if (!codeTouched.current) {
                setValue('code', generateCode(e.target.value), { shouldValidate: false });
              }
            }}
            error={errors.name?.message}
          />
        </div>

        <div className={styles.formGroup}>
          <Controller
            name="code"
            control={control}
            render={({ field }) => (
              <Input
                type="text"
                label="Code"
                required
                placeholder="e.g. FIN"
                value={field.value.toUpperCase()}
                onChange={(e) => {
                  codeTouched.current = true;
                  field.onChange(e.target.value.toUpperCase());
                }}
                error={errors.code?.message}
              />
            )}
          />
          {!isEdit && <p className={styles.hint}>Suggested from the name. You can change it.</p>}
        </div>

        <div className={styles.formGroup}>
          <Input
            label="Description (optional)"
            placeholder="What this department does"
            {...register('description')}
            error={errors.description?.message}
          />
        </div>

        <div className={styles.formGroup}>
          <span className={styles.iconLabel} id="department-icon-label">
            Icon
          </span>
          <div
            className={styles.iconGrid}
            role="radiogroup"
            aria-labelledby="department-icon-label"
          >
            {DEPARTMENT_ICON_IDS.map((iconId) => (
              <button
                key={iconId}
                type="button"
                role="radio"
                aria-checked={selectedIcon === iconId}
                aria-label={iconId}
                className={`${styles.iconButton} ${selectedIcon === iconId ? styles.selected : ''}`}
                onClick={() => setValue('icon', iconId)}
              >
                <DepartmentIcon icon={iconId} />
              </button>
            ))}
          </div>
        </div>
      </form>
    </Dialog>
  );
};
