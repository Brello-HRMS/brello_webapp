import React, { useEffect } from 'react';
import { Code, Tv, Users, Gamepad2, Headphones, Layers, FileText, Banknote } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { useCreateDepartment } from '../../hooks/useCreateDepartment';
import { useUpdateDepartment } from '../../hooks/useUpdateDepartment';
import { Status } from '../../../../types/common';

import styles from './AddDepartmentModal.module.scss';

interface AddDepartmentModalProps {
  open: boolean;
  onClose: () => void;
  department?: Department | null;
}

const icons = [
  { id: 'code', component: <Code size={20} /> },
  { id: 'tv', component: <Tv size={20} /> },
  { id: 'users', component: <Users size={20} /> },
  { id: 'gamepad', component: <Gamepad2 size={20} /> },
  { id: 'headphones', component: <Headphones size={20} /> },
  { id: 'layers', component: <Layers size={20} /> },
  { id: 'file', component: <FileText size={20} /> },
  { id: 'banknote', component: <Banknote size={20} /> },
];

import type { Department } from '../../types/departmentType';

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
  icon: z.string().min(1, 'Please select a department icon'),
  isActive: z.boolean(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

const initialFormValues: DepartmentFormValues = {
  name: '',
  code: '',
  description: '',
  icon: '',
  isActive: true,
};

export const AddDepartmentModal: React.FC<AddDepartmentModalProps> = ({
  open,
  onClose,
  department,
}) => {
  const { mutate: createDept, isPending: isCreating } = useCreateDepartment();
  const { mutate: updateDept, isPending: isUpdating } = useUpdateDepartment();

  const isPending = isCreating || isUpdating;
  const isEdit = !!department;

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
    defaultValues: initialFormValues,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedIcon = watch('icon');

  useEffect(() => {
    if (open) {
      if (department) {
        reset({
          name: department.name,
          code: department.code,
          description: department.description || '',
          icon: department.icon || '',
          isActive: department.status === Status.ACTIVE,
        });
      } else {
        reset(initialFormValues);
      }
    }
  }, [open, department, reset]);

  const onSubmit = (data: DepartmentFormValues) => {
    const payload = {
      name: data.name,
      code: data.code.toUpperCase(),
      description: data.description ?? '',
      icon: data.icon,
      status: data.isActive ? Status.ACTIVE : Status.INACTIVE,
    };

    if (isEdit && department) {
      updateDept(
        { id: department.id, params: payload },
        {
          onSuccess: () => {
            onClose();
          },
        },
      );
    } else {
      createDept(payload, {
        onSuccess: () => {
          onClose();
        },
      });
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
        {isEdit ? 'Save changes' : 'Create department'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={isEdit ? 'Edit Department' : 'Add New Department'}
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="500px"
      position="right"
    >
      <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.formGroup}>
          <Input
            label="Department Name"
            required
            placeholder="e.g., Finance"
            {...register('name')}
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
                label="Department Code"
                required
                placeholder="e.g., FIN-001"
                value={field.value.toUpperCase()}
                onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                error={errors.code?.message}
              />
            )}
          />
        </div>

        <div className={styles.formGroup}>
          <Input
            label="Description"
            placeholder="Enter department description"
            {...register('description')}
            error={errors.description?.message}
          />
        </div>

        <div className={styles.statusRow}>
          <div>
            <label className={styles.statusLabel}>Status</label>
            <span className={styles.statusSubLabel}>Set the initial visibility state</span>
          </div>
          <div className={styles.toggleContainer}>
            <span className={styles.activeText}>Active</span>
            <label className={styles.switch}>
              <input type="checkbox" {...register('isActive')} />
              <span className={styles.slider}></span>
            </label>
          </div>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.iconLabel}>
            Department Icon<span className={styles.required}>*</span>
          </label>
          <div className={styles.iconGrid}>
            {icons.map((icon) => (
              <button
                key={icon.id}
                type="button"
                className={`${styles.iconButton} ${selectedIcon === icon.id ? styles.selected : ''}`}
                onClick={() => setValue('icon', icon.id, { shouldValidate: true })}
              >
                {icon.component}
              </button>
            ))}
          </div>
          {errors.icon && (
            <span
              style={{
                color: 'var(--color-error, #ef4444)',
                fontSize: '12px',
                marginTop: '4px',
                display: 'block',
              }}
            >
              {errors.icon.message}
            </span>
          )}
        </div>
      </form>
    </Dialog>
  );
};
