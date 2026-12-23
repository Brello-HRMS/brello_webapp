import React, { useEffect, useMemo } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog, Button, Select, TimePicker } from '../../../components/common';
import { showToast } from '../../ToastFeature/ShowToast';
import { useEmployees } from '../../employee/hooks/useEmployees';
import { useManualEntry, useUpdateAttendanceRecord } from '../hooks/useAttendance';
import { useShifts } from '../setup/hooks/useShifts';
import { manualEntrySchema } from '../validation/attendanceSchemas';
import { hoursBetween, timeToMinutes, to24h } from '../utils/attendanceFormat';
import { Status } from '../../../types/common';

import styles from './ManualEntryDrawer.module.scss';

import type { z } from 'zod';
import type { DailyPreviewItem } from '../types';

type ManualEntryFormData = z.infer<typeof manualEntrySchema>;

interface ManualEntryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Date pre-filled for a new entry (the day being viewed). */
  defaultDate?: string;
  /** When given, the drawer edits this record instead of adding a new one. */
  record?: DailyPreviewItem | null;
}

const FALLBACK_START = '09:00';
const FALLBACK_END = '18:00';

const formatDuration = (start: string, end: string): string => {
  if (!start || !end || timeToMinutes(end) <= timeToMinutes(start)) return '0h 0m';
  const hours = hoursBetween(start, end);
  const whole = Math.floor(hours);
  return `${whole}h ${Math.round((hours - whole) * 60)}m`;
};

/** Add or edit one day's attendance for an employee. */
export const ManualEntryDrawer: React.FC<ManualEntryDrawerProps> = ({
  isOpen,
  onClose,
  defaultDate = '',
  record,
}) => {
  const isEditing = !!record;
  const { shifts } = useShifts();

  // Pre-fill with the organisation's working hours, not a made-up time
  const defaultShift = useMemo(
    () => shifts.find((s) => s.status === Status.ACTIVE) ?? shifts[0],
    [shifts],
  );
  const shiftStart = defaultShift?.start_time?.slice(0, 5) || FALLBACK_START;
  const shiftEnd = defaultShift?.end_time?.slice(0, 5) || FALLBACK_END;

  const initialValues = useMemo<ManualEntryFormData>(
    () =>
      record
        ? {
            employee_id: record.employee.employee_id,
            date: record.date,
            check_in: to24h(record.check_in) || shiftStart,
            check_out: to24h(record.check_out) || shiftEnd,
            attendance_mode: record.attendance_mode === 'REMOTE_IN' ? 'REMOTE_IN' : 'OFFICE_IN',
            remote_reason: record.remote_reason ?? '',
            notes: record.notes ?? '',
          }
        : {
            employee_id: '',
            date: defaultDate,
            check_in: shiftStart,
            check_out: shiftEnd,
            attendance_mode: 'OFFICE_IN',
            remote_reason: '',
            notes: '',
          },
    [record, defaultDate, shiftStart, shiftEnd],
  );

  const {
    register,
    control,
    setValue,
    reset,
    handleSubmit,
    getFieldState,
    formState: { errors },
  } = useForm<ManualEntryFormData>({
    resolver: zodResolver(manualEntrySchema) as never,
    defaultValues: initialValues,
  });

  const checkIn = useWatch({ control, name: 'check_in' });
  const checkOut = useWatch({ control, name: 'check_out' });
  const attendanceMode = useWatch({ control, name: 'attendance_mode' });

  const { data: employeesResponse, isLoading: isEmployeesLoading } = useEmployees(
    { limit: 1000 },
    { enabled: isOpen && !isEditing },
  );
  const employeeOptions =
    employeesResponse?.data?.data?.map((emp) => ({
      value: emp.id,
      label: `${emp.firstName} ${emp.lastName}`,
    })) || [];

  const { mutate: addManualEntry, isPending: isAdding } = useManualEntry();
  const { mutate: updateRecord, isPending: isUpdating } = useUpdateAttendanceRecord();
  const isPending = isAdding || isUpdating;

  // Reset each time the drawer opens (or switches record)
  useEffect(() => {
    if (isOpen) reset(initialValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, record, defaultDate, reset]);

  // Shifts may arrive after opening: adopt their times unless the user already changed them
  useEffect(() => {
    if (!isOpen || isEditing) return;
    if (!getFieldState('check_in').isDirty) setValue('check_in', shiftStart);
    if (!getFieldState('check_out').isDirty) setValue('check_out', shiftEnd);
  }, [isOpen, isEditing, shiftStart, shiftEnd, getFieldState, setValue]);

  const onValid = (data: ManualEntryFormData) => {
    const remoteReason = data.attendance_mode === 'REMOTE_IN' ? data.remote_reason || null : null;
    if (record) {
      updateRecord(
        {
          id: record.attendance_id,
          payload: {
            check_in: data.check_in,
            check_out: data.check_out,
            attendance_mode: data.attendance_mode,
            ...(remoteReason ? { remote_reason: remoteReason } : {}),
            notes: data.notes ?? '',
          },
        },
        { onSuccess: onClose },
      );
      return;
    }
    addManualEntry(
      {
        employee_id: data.employee_id,
        date: data.date,
        check_in: data.check_in,
        check_out: data.check_out,
        attendance_mode: data.attendance_mode,
        remote_reason: remoteReason,
        notes: data.notes ?? '',
      },
      { onSuccess: onClose },
    );
  };

  const handleSave = handleSubmit(onValid, () =>
    showToast('Please correct validation errors', 'error'),
  );

  const actions = (
    <div className={styles.footer}>
      <Button variant="secondary" onClick={onClose} disabled={isPending}>
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleSave}
        disabled={isPending || (!isEditing && isEmployeesLoading)}
      >
        {isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Save entry'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={isEditing ? 'Edit attendance' : 'Add manual entry'}
      open={isOpen}
      onClose={onClose}
      actions={actions}
      position="right"
      maxWidth="500px"
    >
      <div className={styles.body}>
        {isEditing && record ? (
          <div className={styles.readOnlyField}>
            <span className={styles.readOnlyLabel}>Employee</span>
            <span className={styles.readOnlyValue}>
              {record.employee.name} · {record.date}
            </span>
          </div>
        ) : (
          <>
            <Controller
              name="employee_id"
              control={control}
              render={({ field }) => (
                <Select
                  label="Employee"
                  required
                  options={employeeOptions}
                  value={field.value}
                  onChange={(val) => field.onChange(String(val))}
                  placeholder={isEmployeesLoading ? 'Loading employees...' : 'Select employee'}
                  disabled={isEmployeesLoading || isPending}
                  error={errors.employee_id?.message}
                />
              )}
            />

            <div className={styles.formGroup}>
              <label htmlFor="manual-entry-date">
                Date<span className={styles.required}>*</span>
              </label>
              <div className={`${styles.inputWrapper} ${errors.date ? styles.hasError : ''}`}>
                <input id="manual-entry-date" type="date" {...register('date')} />
              </div>
              {errors.date?.message && (
                <span className={styles.errorMessage}>{errors.date.message}</span>
              )}
            </div>
          </>
        )}

        <div className={styles.row}>
          <Controller
            name="check_in"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="Check-in"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.check_in?.message}
              />
            )}
          />
          <Controller
            name="check_out"
            control={control}
            render={({ field }) => (
              <TimePicker
                label="Check-out"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.check_out?.message}
              />
            )}
          />
        </div>
        {!isEditing && defaultShift && (
          <span className={styles.hint}>
            Times are pre-filled from the {defaultShift.name} shift.
          </span>
        )}

        <div className={styles.calculatedHours}>
          <span className={styles.label}>Total hours</span>
          <span className={styles.value}>{formatDuration(checkIn, checkOut)}</span>
        </div>

        <div className={styles.formGroup}>
          <label>
            Work mode<span className={styles.required}>*</span>
          </label>
          <div className={styles.statusOptions} role="radiogroup" aria-label="Work mode">
            {(
              [
                ['OFFICE_IN', 'Office', styles.officeMode],
                ['REMOTE_IN', 'Remote', styles.remoteMode],
              ] as const
            ).map(([value, label, modeClass]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={attendanceMode === value}
                className={`${styles.statusOption} ${modeClass} ${attendanceMode === value ? styles.active : ''}`}
                onClick={() => setValue('attendance_mode', value, { shouldValidate: true })}
              >
                <span className={styles.dot} /> {label}
              </button>
            ))}
          </div>
        </div>

        {attendanceMode === 'REMOTE_IN' && (
          <div className={styles.formGroup}>
            <label htmlFor="manual-entry-remote-reason">
              Remote reason<span className={styles.required}>*</span>
            </label>
            <div
              className={`${styles.inputWrapper} ${errors.remote_reason ? styles.hasError : ''}`}
            >
              <textarea
                id="manual-entry-remote-reason"
                rows={2}
                placeholder="Enter reason for remote work..."
                {...register('remote_reason')}
              />
            </div>
            {errors.remote_reason?.message && (
              <span className={styles.errorMessage}>{errors.remote_reason.message}</span>
            )}
          </div>
        )}

        <div className={styles.formGroup}>
          <label htmlFor="manual-entry-notes">Notes</label>
          <div className={styles.inputWrapper}>
            <textarea
              id="manual-entry-notes"
              rows={3}
              placeholder="Add supporting notes for this attendance update..."
              {...register('notes')}
            />
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default ManualEntryDrawer;
