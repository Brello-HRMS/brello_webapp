import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog, Button, Select, TimePicker } from '../common';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { useEmployees } from '../../features/employee/hooks/useEmployees';
import { useManualEntry } from '../../features/attendance/hooks/useAttendance';
import { manualEntrySchema } from '../../features/attendance/validation/attendanceSchemas';

type ManualEntryFormData = z.infer<typeof manualEntrySchema>;

import styles from './AddManualEntryModal.module.scss';

interface AddManualEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const calculateTotalHours = (start: string, end: string): string => {
  if (!start || !end) return '0h 0m';
  const [startH, startM] = start.split(':').map(Number);
  const [endH, endM] = end.split(':').map(Number);

  if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) {
    return '0h 0m';
  }

  const diffMinutes = endH * 60 + endM - (startH * 60 + startM);
  if (diffMinutes < 0) {
    return '0h 0m';
  }

  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  return `${hours}h ${minutes}m`;
};

const DEFAULT_VALUES: ManualEntryFormData = {
  employee_id: '',
  date: '',
  check_in: '09:00',
  check_out: '17:35',
  attendance_mode: 'OFFICE_IN',
  remote_reason: '',
  notes: '',
};

const AddManualEntryModal: React.FC<AddManualEntryModalProps> = ({ isOpen, onClose }) => {
  const {
    register,
    control,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<ManualEntryFormData>({
    resolver: zodResolver(manualEntrySchema) as never,
    defaultValues: DEFAULT_VALUES,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const checkIn = watch('check_in');
  const checkOut = watch('check_out');
  const attendanceMode = watch('attendance_mode');

  // Only while open: the modal stays mounted on the daily preview page
  const { data: employeesResponse, isLoading: isEmployeesLoading } = useEmployees(
    { limit: 1000 },
    { enabled: isOpen },
  );
  const employeeOptions =
    employeesResponse?.data?.data?.map((emp) => ({
      value: emp.id,
      label: `${emp.firstName} ${emp.lastName}`,
    })) || [];

  const { mutate: addManualEntry, isPending } = useManualEntry();

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      reset(DEFAULT_VALUES);
    }
  }, [isOpen, reset]);

  // Validate check-in and check-out reactive changes inline during render
  const isTimeError =
    checkIn &&
    checkOut &&
    (() => {
      const [inH, inM] = checkIn.split(':').map(Number);
      const [outH, outM] = checkOut.split(':').map(Number);
      const inMinutes = inH * 60 + inM;
      const outMinutes = outH * 60 + outM;
      return outMinutes <= inMinutes;
    })();

  const effectiveCheckOutError = isTimeError
    ? 'End time must be after start time'
    : errors.check_out?.message;

  const onValid = (data: ManualEntryFormData) => {
    addManualEntry(
      {
        employee_id: data.employee_id,
        date: data.date,
        check_in: data.check_in,
        check_out: data.check_out,
        attendance_mode: data.attendance_mode,
        remote_reason: data.attendance_mode === 'REMOTE_IN' ? data.remote_reason || null : null,
        notes: data.notes ?? '',
      },
      {
        onSuccess: () => {
          onClose();
        },
      },
    );
  };

  const onInvalid = () => {
    showToast('Please correct validation errors', 'error');
  };

  const handleSave = handleSubmit(onValid, onInvalid);

  const actions = (
    <div className={styles.footer}>
      <Button variant="secondary" onClick={onClose} disabled={isPending}>
        Cancel
      </Button>
      <Button variant="primary" onClick={handleSave} disabled={isPending || isEmployeesLoading}>
        {isPending ? 'Saving...' : 'Save Entry'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title="Add Manual Entry"
      open={isOpen}
      onClose={onClose}
      actions={actions}
      position="right"
      maxWidth="500px"
    >
      <div className={styles.body}>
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
              placeholder={isEmployeesLoading ? 'Loading employees...' : 'Select Employee'}
              disabled={isEmployeesLoading || isPending}
              error={errors.employee_id?.message}
            />
          )}
        />

        <div className={styles.formGroup}>
          <label>
            Date<span className={styles.required}>*</span>
          </label>
          <div className={`${styles.inputWrapper} ${errors.date ? styles.hasError : ''}`}>
            <input type="date" {...register('date')} />
          </div>
          {errors.date?.message && (
            <span className={styles.errorMessage}>{errors.date.message}</span>
          )}
        </div>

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
                error={effectiveCheckOutError}
              />
            )}
          />
        </div>

        <div className={styles.calculatedHours}>
          <span className={styles.label}>Calculated Total Hours</span>
          <span className={styles.value}>{calculateTotalHours(checkIn, checkOut)}</span>
        </div>

        <div className={styles.formGroup}>
          <label>
            Attendance Mode<span className={styles.required}>*</span>
          </label>
          <div className={styles.statusOptions}>
            <div
              className={`${styles.statusOption} ${styles.officeMode} ${attendanceMode === 'OFFICE_IN' ? styles.active : ''}`}
              onClick={() => setValue('attendance_mode', 'OFFICE_IN', { shouldValidate: true })}
            >
              <div className={styles.dot}></div> Office
            </div>
            <div
              className={`${styles.statusOption} ${styles.remoteMode} ${attendanceMode === 'REMOTE_IN' ? styles.active : ''}`}
              onClick={() => setValue('attendance_mode', 'REMOTE_IN', { shouldValidate: true })}
            >
              <div className={styles.dot}></div> Remote
            </div>
          </div>
        </div>

        {attendanceMode === 'REMOTE_IN' && (
          <div className={styles.formGroup}>
            <label>
              Remote Reason<span className={styles.required}>*</span>
            </label>
            <div
              className={`${styles.inputWrapper} ${errors.remote_reason ? styles.hasError : ''}`}
            >
              <textarea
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
          <label>Notes</label>
          <div className={styles.inputWrapper}>
            <textarea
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

export default AddManualEntryModal;
