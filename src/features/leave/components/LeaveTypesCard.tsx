import React, { useState } from 'react';
import { useFormContext, useFieldArray, Controller } from 'react-hook-form';
import { Plus, X } from 'lucide-react';

import { Button } from '../../../components/common/Button/Button';
import { ToggleButton } from '../../../components/common/ToggleButton/ToggleButton';
import { WarningModal } from '../../../components/common/WarningModal/WarningModal';
import { Select } from '../../../components/ui/Select/Select';
import { Input } from '../../../components/ui/Input/Input';
import { sumLeaveDays, type LeaveConfigFormValues } from '../schemas/leaveConfig.schema';

import styles from './LeaveTypesCard.module.scss';

const ACCRUAL_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

// Common starting points, offered while the list is empty.
const SUGGESTED_TYPES = [
  { name: 'Casual leave', days: 12 },
  { name: 'Sick leave', days: 6 },
  { name: 'Earned leave', days: 15 },
];

export const LeaveTypesCard: React.FC = () => {
  const {
    control,
    watch,
    formState: { errors },
  } = useFormContext<LeaveConfigFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'leaveTypes',
  });

  const leaveTypes = watch('leaveTypes') || [];
  const allocatedDays = sumLeaveDays(leaveTypes);
  const [pendingRemoval, setPendingRemoval] = useState<number | null>(null);

  // Types already saved may have balances and requests against them, so confirm first
  const handleRemove = (index: number) => {
    if (leaveTypes[index]?.id) {
      setPendingRemoval(index);
    } else {
      remove(index);
    }
  };

  const handleAddLeaveType = () => {
    append({
      name: '',
      days: 0,
      accrual: 'none',
      allowHalfDay: false,
    });
  };

  return (
    <div id="leave-types-card" className={styles.card}>
      <div className={styles.header}>
        <h3>Leave types</h3>
      </div>
      <div className={styles.content}>
        <div className={styles.badge}>
          Total: {allocatedDays} {allocatedDays === 1 ? 'day' : 'days'} a year
        </div>
        {errors.leaveTypes?.root?.message && (
          <p className={styles.errorMessage}>{errors.leaveTypes.root.message}</p>
        )}

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Days per year for each leave type</div>

          <div className={styles.tableHeader}>
            <div className={styles.colName}>Leave type</div>
            <div className={styles.colDays}>Days</div>
            <div className={styles.colAccrual}>Accrual</div>
            <div className={styles.colHalfDay}>Half day</div>
            <div className={styles.colAction}></div>
          </div>

          <div className={styles.leaveTypesList}>
            {fields.map((field, index) => (
              <div key={field.id} className={styles.leaveTypeRow}>
                <div className={styles.colName}>
                  <Controller
                    name={`leaveTypes.${index}.name`}
                    control={control}
                    render={({ field: inputField, fieldState }) => (
                      <Input
                        value={inputField.value}
                        onChange={inputField.onChange}
                        placeholder="Leave name"
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                </div>
                <div className={styles.colDays}>
                  <Controller
                    name={`leaveTypes.${index}.days`}
                    control={control}
                    render={({ field: inputField, fieldState }) => (
                      <Input
                        type="number"
                        value={inputField.value}
                        onChange={(e) =>
                          inputField.onChange(e.target.value ? Number(e.target.value) : 0)
                        }
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                </div>
                <div className={styles.colAccrual}>
                  <Controller
                    name={`leaveTypes.${index}.accrual`}
                    control={control}
                    render={({ field: inputField }) => (
                      <Select
                        value={inputField.value}
                        onChange={(e) => inputField.onChange(e.target.value)}
                        options={ACCRUAL_OPTIONS}
                      />
                    )}
                  />
                </div>
                <div className={styles.colHalfDay}>
                  <span className={styles.mobileLabel}>Half day</span>
                  <Controller
                    name={`leaveTypes.${index}.allowHalfDay`}
                    control={control}
                    render={({ field: inputField }) => (
                      <ToggleButton checked={!!inputField.value} onChange={inputField.onChange} />
                    )}
                  />
                </div>
                <div className={styles.colAction}>
                  <button
                    className={styles.removeBtn}
                    onClick={() => handleRemove(index)}
                    type="button"
                    title="Remove leave type"
                    aria-label="Remove leave type"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {leaveTypes.length === 0 && (
            <div className={styles.addBtnWrapper}>
              {SUGGESTED_TYPES.map((s) => (
                <Button
                  key={s.name}
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    append({ name: s.name, days: s.days, accrual: 'none', allowHalfDay: false })
                  }
                >
                  <Plus size={16} />
                  {s.name} ({s.days} days)
                </Button>
              ))}
            </div>
          )}

          <div className={styles.addBtnWrapper}>
            <Button type="button" variant="secondary" onClick={handleAddLeaveType}>
              <Plus size={16} />
              Add leave type
            </Button>
          </div>
        </div>
      </div>

      <WarningModal
        isOpen={pendingRemoval !== null}
        onClose={() => setPendingRemoval(null)}
        title="Remove this leave type?"
        description={`"${
          pendingRemoval !== null ? leaveTypes[pendingRemoval]?.name || 'This type' : ''
        }" may already have balances and requests. Employees won't be able to apply for it once you save.`}
        actionLabel="Remove"
        onAction={() => {
          if (pendingRemoval !== null) remove(pendingRemoval);
          setPendingRemoval(null);
        }}
      />
    </div>
  );
};
