import React, { useEffect, useRef, useState } from 'react';
import { useForm, Controller, useWatch, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog, Button, TimePicker, ToggleButton } from '../../../../components/common';
import { AdvancedSection } from '../../components/AdvancedSection';
import { hoursBetween } from '../../utils/attendanceFormat';
import { Input } from '../../../../components/ui/Input/Input';
import { useShifts } from '../hooks/useShifts';
import { shiftSchema } from '../validation/shiftSchema';
import { Status, type ApiError } from '../../../../types/common';

import styles from './CreateShiftModal.module.scss';

import type { ShiftFormInput, ShiftFormOutput } from '../validation/shiftSchema';
import type { IShift } from '../types/setupTypes';

interface CreateShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: IShift | null;
}

// If the flag wasn't saved correctly, infer it from times (end < start means spans midnight)
function detectNightShift(data?: IShift | null): boolean {
  if (data?.is_night_shift) return true;
  if (data?.start_time && data?.end_time) return data.end_time < data.start_time;
  return false;
}

const getInitialForm = (data?: IShift | null): ShiftFormInput => ({
  name: data?.name ?? '',
  start_time: data?.start_time ?? '',
  end_time: data?.end_time ?? '',
  is_night_shift: detectNightShift(data),
  late_grace_minutes: data?.late_grace_minutes ?? 15,
  auto_checkout_time: data?.auto_checkout_time ?? '',
  full_day_hours: data?.full_day_hours ?? 8,
  half_day_hours: data?.half_day_hours ?? 4,
});

const CreateShiftModal: React.FC<CreateShiftModalProps> = ({ isOpen, onClose, initialData }) => {
  const { createShift, isCreating, updateShift, isUpdating, changeShiftStatus, isChangingStatus } =
    useShifts();

  const isEditing = !!initialData;
  const isSaving = isCreating || isUpdating || isChangingStatus;

  const [localStatus, setLocalStatus] = useState<string>(initialData?.status ?? Status.ACTIVE);
  const [statusError, setStatusError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setError,
    setValue,
    getFieldState,
    formState: { errors },
  } = useForm<ShiftFormInput, unknown, ShiftFormOutput>({
    resolver: zodResolver(shiftSchema),
    defaultValues: getInitialForm(initialData),
  });

  const startTime = useWatch({ control, name: 'start_time' });
  const endTime = useWatch({ control, name: 'end_time' });
  const fullDayHours = useWatch({ control, name: 'full_day_hours' });
  const halfDayHours = useWatch({ control, name: 'half_day_hours' });
  const graceMinutes = useWatch({ control, name: 'late_grace_minutes' });
  const autoCheckout = useWatch({ control, name: 'auto_checkout_time' });
  // A shift that ends before it starts runs past midnight
  const isNightShift = !!startTime && !!endTime && endTime < startTime;

  // Full-day hours follow the shift length unless changed under Advanced.
  // Saved values are kept until the times themselves are changed.
  const initialTimes = useRef(`${initialData?.start_time ?? ''}-${initialData?.end_time ?? ''}`);
  useEffect(() => {
    if (!startTime || !endTime || startTime === endTime) return;
    if (isEditing && `${startTime}-${endTime}` === initialTimes.current) return;
    if (getFieldState('full_day_hours').isDirty) return;
    const derived = hoursBetween(startTime, endTime);
    setValue('full_day_hours', derived);
    if (!getFieldState('half_day_hours').isDirty) {
      setValue('half_day_hours', Math.round((derived / 2) * 100) / 100);
    }
  }, [startTime, endTime, isEditing, getFieldState, setValue]);

  const onSubmit: SubmitHandler<ShiftFormOutput> = async (data) => {
    // Status change must succeed before saving other fields
    if (isEditing && initialData && localStatus !== initialData.status) {
      try {
        await changeShiftStatus({ id: initialData.id, status: localStatus });
        setStatusError(null);
      } catch (err) {
        setStatusError((err as ApiError)?.response?.data?.message || 'Failed to update status');
        return;
      }
    }

    try {
      const payload = {
        ...data,
        is_night_shift: data.end_time < data.start_time,
        auto_checkout_time: data.auto_checkout_time || undefined,
      };
      if (isEditing && initialData) {
        await updateShift({ id: initialData.id, data: payload });
      } else {
        await createShift(payload);
      }
      onClose();
    } catch (err) {
      const message = (err as ApiError)?.response?.data?.message || 'Error!';
      if (message === 'auto_checkout_time must be >= end_time') {
        setError('auto_checkout_time', {
          type: 'manual',
          message: 'Auto checkout time must be after or equal to end time',
        });
      }
    }
  };

  const actions = (
    <>
      <Button variant="secondary" onClick={onClose} style={{ flex: 1 }} disabled={isSaving}>
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleSubmit(onSubmit)}
        style={{ flex: 1 }}
        disabled={isSaving}
      >
        {isSaving ? 'Saving...' : isEditing ? 'Update' : 'Save'}
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit shift' : 'Create shift'}
      position="right"
      maxWidth="480px"
      actions={actions}
    >
      <div className={styles.formSection}>
        <div style={{ marginBottom: '16px' }}>
          <Input
            label="Shift name"
            placeholder="e.g., General shift"
            required
            error={errors.name?.message}
            {...register('name')}
          />
        </div>
        <div className={styles.row}>
          <Controller
            name="start_time"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="Starts at"
                value={field.value}
                onChange={field.onChange}
                required
                error={errors.start_time?.message}
              />
            )}
          />
          <Controller
            name="end_time"
            control={control}
            render={({ field }) => (
              <TimePicker
                label={isNightShift ? 'Ends at (next day)' : 'Ends at'}
                value={field.value}
                onChange={field.onChange}
                required
                error={errors.end_time?.message}
              />
            )}
          />
        </div>
        {startTime && endTime && startTime !== endTime && (
          <p className={styles.hintText}>
            Full day = {String(fullDayHours ?? '')} h{isNightShift ? ' · runs past midnight' : ''}
          </p>
        )}
        {errors.full_day_hours?.message && (
          <p className={styles.errorText}>{errors.full_day_hours.message}</p>
        )}

        <AdvancedSection
          summary={`Late after ${graceMinutes || 0} min · half day ${String(halfDayHours ?? '')} h · ${
            autoCheckout ? `auto check-out ${autoCheckout}` : 'no auto check-out'
          }`}
          defaultOpen={
            !!errors.late_grace_minutes ||
            !!errors.half_day_hours ||
            !!errors.auto_checkout_time ||
            !!errors.full_day_hours
          }
        >
          <Input
            label="Late after (grace, minutes)"
            type="number"
            error={errors.late_grace_minutes?.message}
            {...register('late_grace_minutes', { valueAsNumber: true })}
          />
          <div className={styles.row}>
            <Input
              label="Full day hours"
              type="number"
              error={errors.full_day_hours?.message}
              {...register('full_day_hours', { valueAsNumber: true })}
            />
            <Input
              label="Half day hours"
              type="number"
              error={errors.half_day_hours?.message}
              {...register('half_day_hours', { valueAsNumber: true })}
            />
          </div>
          <Controller
            name="auto_checkout_time"
            control={control}
            render={({ field }) => (
              <TimePicker
                label={isNightShift ? 'Auto check-out at (next day)' : 'Auto check-out at'}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.auto_checkout_time?.message}
              />
            )}
          />
        </AdvancedSection>
      </div>

      {isEditing && (
        <div className={styles.formSection}>
          <div className={styles.sectionTitle}>Status</div>
          <div className={styles.toggleRow}>
            <div>
              <span className={styles.toggleLabel}>
                {localStatus === Status.ACTIVE ? 'Active' : 'Inactive'}
              </span>
              {statusError && <p className={styles.errorText}>{statusError}</p>}
            </div>
            <ToggleButton
              checked={localStatus === Status.ACTIVE}
              onChange={(v) => {
                setLocalStatus(v ? Status.ACTIVE : Status.INACTIVE);
                setStatusError(null);
              }}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
};

export default CreateShiftModal;
