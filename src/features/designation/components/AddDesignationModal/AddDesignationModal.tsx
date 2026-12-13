import React, { useEffect } from 'react';
import { Code, Tv, Users, Gamepad2, Headphones, Layers, FileText, Banknote } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { useCreateDesignation } from '../../hooks/useCreateDesignation';
import { useUpdateDesignation } from '../../hooks/useUpdateDesignation';
import { Status } from '../../../../types/common';
import { Select } from '../../../../components/ui/Select/Select';
import { useDepartments } from '../../../department/hooks/useDepartments';

import styles from './AddDesignationModal.module.scss';

import type { Designation, CreateDesignationParams } from '../../types/designationType';
import type { Department } from '../../../department/types/departmentType';

interface AddDesignationModalProps {
  open: boolean;
  onClose: () => void;
  designation?: Designation | null;
}

const departmentIcons: Record<string, React.ReactNode> = {
  code: <Code size={20} />,
  tv: <Tv size={20} />,
  users: <Users size={20} />,
  gamepad: <Gamepad2 size={20} />,
  headphones: <Headphones size={20} />,
  layers: <Layers size={20} />,
  file: <FileText size={20} />,
  banknote: <Banknote size={20} />,
};

const designationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Designation name is required')
    .max(100, 'Designation name must be at most 100 characters'),
  code: z
    .string()
    .trim()
    .min(1, 'Designation code is required')
    .max(20, 'Designation code must be at most 20 characters'),
  department_id: z.string().trim().min(1, 'Department is required'),
  isActive: z.boolean(),
});

type DesignationFormValues = z.infer<typeof designationSchema>;

const initialFormValues: DesignationFormValues = {
  code: '',
  title: '',
  department_id: '',
  isActive: true,
};

export const AddDesignationModal: React.FC<AddDesignationModalProps> = ({
  open,
  onClose,
  designation,
}) => {
  const { mutate: createDesig, isPending: isCreating } = useCreateDesignation();
  const { mutate: updateDesig, isPending: isUpdating } = useUpdateDesignation();

  const isPending = isCreating || isUpdating;
  const isEdit = !!designation;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<DesignationFormValues>({
    resolver: zodResolver(designationSchema),
    defaultValues: initialFormValues,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const departmentId = watch('department_id');

  useEffect(() => {
    if (open) {
      if (designation) {
        reset({
          code: designation.code,
          title: designation.title,
          department_id: designation.department_id || '',
          isActive: designation.status === Status.ACTIVE,
        });
      } else {
        reset(initialFormValues);
      }
    }
  }, [open, designation, reset]);

  const onSubmit = (data: DesignationFormValues) => {
    const payload: CreateDesignationParams = {
      code: data.code.toUpperCase(),
      title: data.title,
      status: data.isActive ? Status.ACTIVE : Status.INACTIVE,
      department_id: data.department_id,
    };

    if (isEdit && designation) {
      updateDesig(
        { id: designation.id, params: payload },
        {
          onSuccess: () => {
            onClose();
          },
        },
      );
    } else {
      createDesig(payload, {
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
      >
        {isEdit ? 'Save changes' : 'Create designation'}
      </Button>
    </div>
  );

  const { data: response } = useDepartments({ limit: 100 });
  const departmentOptions =
    response?.data.data.map((department: Department) => ({
      label: department.name,
      value: department.id,
    })) || [];

  const selectedDepartment = response?.data.data.find(
    (dept: Department) => dept.id === departmentId,
  );

  return (
    <Dialog
      title={isEdit ? 'Edit Designation' : 'Add New Designation'}
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="500px"
      position="right"
    >
      <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.formGroup}>
          <Input
            label="Designation Name*"
            required
            placeholder="e.g., Senior Developer"
            {...register('title')}
            error={errors.title?.message}
          />
        </div>

        <div>
          <Input
            label="Designation Code*"
            required
            placeholder="e.g., SD"
            {...register('code')}
            error={errors.code?.message}
          />
        </div>

        <div>
          <Select
            label="Department*"
            required
            placeholder="Select department"
            {...register('department_id')}
            options={departmentOptions}
            error={errors.department_id?.message}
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

        <div className={styles.departmentIconCard}>
          <div className={styles.departmentIconBox}>
            {selectedDepartment?.icon ? (
              departmentIcons[selectedDepartment.icon] || <Code size={20} />
            ) : (
              <Code size={20} />
            )}
          </div>
          <div className={styles.departmentIconInfo}>
            <span className={styles.departmentIconTitle}>Department Icon</span>
            <span className={styles.departmentIconDesc}>
              This designation will automatically use the selected department's icon.
            </span>
          </div>
        </div>
      </form>
    </Dialog>
  );
};
