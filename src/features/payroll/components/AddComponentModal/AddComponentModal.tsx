import React, { useEffect, useState } from 'react';
import { useForm, Controller, useWatch, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { addComponentSchema } from '../../validation/payrollSchema';
import { Input } from '../../../../components/ui/Input/Input';
import { Select, type SelectOption } from '../../../../components/common/Select/Select';
import { ToggleButton } from '../../../../components/common/ToggleButton/ToggleButton';
import { Button } from '../../../../components/common/Button/Button';
import { Dialog } from '../../../../components/common/Dialog/Dialog';

import styles from './AddComponentModal.module.scss';

import type { AddComponentFormData, SalaryComponent } from '../../types/payrollConfigTypes';

const COMPONENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'earning', label: 'Paid to the employee (earning)' },
  { value: 'deduction', label: 'Taken from pay (deduction)' },
  { value: 'bonus', label: 'Bonus' },
];

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'fixed', label: 'Fixed — same every month' },
  { value: 'variable', label: 'Variable — changes month to month' },
  { value: 'statutory', label: 'Statutory — required by law' },
];

const CALCULATION_TYPE_OPTIONS: SelectOption[] = [
  { value: 'fixed', label: 'A fixed amount' },
  { value: 'percentage', label: 'A percentage of something else' },
  { value: 'residual', label: 'Whatever is left of the CTC' },
];

interface AddComponentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: AddComponentFormData) => Promise<void> | void;
  initialData?: SalaryComponent | null;
  availableComponents: SalaryComponent[];
  isSaving?: boolean;
}

export const AddComponentModal: React.FC<AddComponentModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  availableComponents,
  isSaving = false,
}) => {
  const isEditMode = !!initialData;
  const isDefault = initialData?.is_default ?? false;

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AddComponentFormData>({
    resolver: zodResolver(addComponentSchema),
    defaultValues: {
      name: '',
      componentType: 'earning',
      category: 'fixed',
      calculationType: 'fixed',
      value: '',
      taxable: false,
      status: true,
    },
  });

  const calculationType = useWatch({ control, name: 'calculationType' });
  const isPercentage = calculationType === 'percentage';
  const isResidual = calculationType === 'residual';
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        reset({
          name: initialData.name,
          componentType: initialData.component_type,
          category: initialData.category,
          calculationType: initialData.calculation_type,
          value:
            initialData.value !== undefined && initialData.value !== null
              ? String(initialData.value)
              : '',
          calculateFrom: initialData.calculate_from ?? '',
          taxable: initialData.is_taxable,
          status: initialData.is_active,
        });
      } else {
        reset({
          name: '',
          componentType: 'earning',
          category: 'fixed',
          calculationType: 'fixed',
          value: '',
          calculateFrom: '',
          taxable: false,
          status: true,
        });
      }
    }
  }, [isOpen, initialData, reset]);

  const onSubmit: SubmitHandler<AddComponentFormData> = async (data) => {
    try {
      await onSave(data);
      onClose();
    } catch {
      // Mutation hook shows error toast; keep modal open
    }
  };

  // UUID-based: show CTC as a virtual option + all other components except self
  const baseComponentOptions: SelectOption[] = [
    { value: '', label: 'CTC (Cost to Company)' },
    ...availableComponents
      .filter((c) => c.id !== initialData?.id)
      .map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <Dialog
      title={isEditMode ? 'Edit salary component' : 'Add salary component'}
      open={isOpen}
      onClose={onClose}
      maxWidth="480px"
      actions={
        <div className={styles.footer}>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit(onSubmit)} isLoading={isSaving}>
            Save
          </Button>
        </div>
      }
      position="right"
    >
      <div className={styles.formBody}>
        {isDefault && (
          <div className={styles.defaultBadge}>
            Built-in component — you can change its value and whether it is active
          </div>
        )}

        <Input
          label="Name*"
          placeholder="e.g. Medical allowance"
          error={errors.name?.message}
          disabled={isDefault}
          {...register('name')}
        />

        <Controller
          name="componentType"
          control={control}
          render={({ field }) => (
            <Select
              label="Is it paid to or taken from the employee?"
              required
              options={COMPONENT_TYPE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.componentType?.message}
              disabled={isDefault}
            />
          )}
        />

        <Controller
          name="calculationType"
          control={control}
          render={({ field }) => (
            <Select
              label="How is it worked out?"
              required
              options={CALCULATION_TYPE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.calculationType?.message}
              disabled={isDefault}
            />
          )}
        />

        {isPercentage && (
          <Controller
            name="calculateFrom"
            control={control}
            render={({ field }) => (
              <Select
                label="Percentage of*"
                required
                options={baseComponentOptions}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.calculateFrom?.message}
                disabled={isDefault}
              />
            )}
          />
        )}

        {isResidual ? (
          <p className={styles.hint}>
            The amount is whatever remains of the CTC after the other earnings. Use this for one
            balancing component such as Special allowance.
          </p>
        ) : (
          <Input
            label={isPercentage ? 'Percentage (%)*' : 'Monthly amount (₹)*'}
            type="number"
            placeholder="0"
            error={errors.value?.message}
            {...register('value')}
          />
        )}

        <button
          type="button"
          className={styles.moreToggle}
          aria-expanded={showMore}
          onClick={() => setShowMore((v) => !v)}
        >
          {showMore ? 'Fewer options' : 'More options'}
        </button>

        {showMore && (
          <>
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <Select
                  label="Category"
                  required
                  options={CATEGORY_OPTIONS}
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.category?.message}
                  disabled={isDefault}
                />
              )}
            />

            <div className={styles.toggleRow}>
              <span className={styles.toggleLabel}>Counts as taxable income</span>
              <Controller
                name="taxable"
                control={control}
                render={({ field }) => (
                  <ToggleButton checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>

            <div className={styles.toggleRow}>
              <span className={styles.toggleLabel}>Active</span>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <ToggleButton checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
