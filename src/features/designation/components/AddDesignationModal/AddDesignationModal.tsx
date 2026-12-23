import React, { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/ui/Select/Select';
import { useCreateDesignation } from '../../hooks/useCreateDesignation';
import { useUpdateDesignation } from '../../hooks/useUpdateDesignation';
import { useDepartments } from '../../../department/hooks/useDepartments';
import { generateCode } from '../../../department/utils/generateCode';
import { Status } from '../../../../types/common';

import styles from './AddDesignationModal.module.scss';

import type { Designation } from '../../types/designationType';
import type { MasterFormModalProps } from '../../../department/components/MasterList/masterListTypes';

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
});

type DesignationFormValues = z.infer<typeof designationSchema>;

const emptyValues: DesignationFormValues = { code: '', title: '', department_id: '' };

/**
 * Add or edit a designation. The code is suggested from the name and cannot
 * be changed after creation (the API ignores code changes).
 */
export const AddDesignationModal: React.FC<MasterFormModalProps<Designation>> = ({
  open,
  onClose,
  item: designation,
}) => {
  const { mutate: createDesig, isPending: isCreating } = useCreateDesignation();
  const { mutate: updateDesig, isPending: isUpdating } = useUpdateDesignation();
  const { data: response } = useDepartments(
    { status: Status.ACTIVE, limit: 200 },
    { enabled: open },
  );

  const isPending = isCreating || isUpdating;
  const isEdit = !!designation;
  const codeTouched = useRef(isEdit);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<DesignationFormValues>({
    resolver: zodResolver(designationSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (!open) return;
    codeTouched.current = !!designation;
    reset(
      designation
        ? {
            code: designation.code,
            title: designation.title,
            department_id: designation.department_id || '',
          }
        : emptyValues,
    );
  }, [open, designation, reset]);

  const departmentOptions = (response?.data?.data ?? []).map((department) => ({
    label: department.name,
    value: department.id,
  }));

  const titleField = register('title');

  const onSubmit = (data: DesignationFormValues) => {
    if (isEdit && designation) {
      updateDesig(
        { id: designation.id, params: { title: data.title, department_id: data.department_id } },
        { onSuccess: onClose },
      );
    } else {
      createDesig(
        {
          code: data.code.toUpperCase(),
          title: data.title,
          status: Status.ACTIVE,
          department_id: data.department_id,
        },
        { onSuccess: onClose },
      );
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
        {isEdit ? 'Save changes' : 'Add designation'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={isEdit ? 'Edit designation' : 'Add designation'}
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="500px"
      position="right"
    >
      <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input
          label="Designation name"
          required
          placeholder="e.g. Senior developer"
          autoFocus
          {...titleField}
          onChange={(e) => {
            void titleField.onChange(e);
            if (!codeTouched.current) {
              setValue('code', generateCode(e.target.value));
            }
          }}
          error={errors.title?.message}
        />

        <div>
          <Controller
            name="code"
            control={control}
            render={({ field }) => (
              <Input
                label="Code"
                required
                placeholder="e.g. SD"
                value={field.value.toUpperCase()}
                onChange={(e) => {
                  codeTouched.current = true;
                  field.onChange(e.target.value.toUpperCase());
                }}
                disabled={isEdit}
                error={errors.code?.message}
              />
            )}
          />
          <p className={styles.hint}>
            {isEdit
              ? "A designation's code can't be changed."
              : 'Suggested from the name. You can change it.'}
          </p>
        </div>

        <Select
          label="Department"
          required
          placeholder="Select department"
          {...register('department_id')}
          options={departmentOptions}
          error={errors.department_id?.message}
        />
      </form>
    </Dialog>
  );
};
