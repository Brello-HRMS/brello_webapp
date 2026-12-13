import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import moment from 'moment';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/ui/Select/Select';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { TimePicker } from '../../../../components/common/TimePicker/TimePicker';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { getAuthUser } from '../../../../utils/authUtils';
import { TIME_24H_REGEX } from '../../../../utils/validation';
import styles from '../TimesheetPage.module.scss';

import type { ProjectData, TimesheetEntryData } from './ProjectHoursTable';

const timesheetEntrySchema = z
  .object({
    project: z.string().trim().min(1, 'Project is required.'),
    date: z.string().trim().min(1, 'Date is required.'),
    startTime: z.string().trim().regex(TIME_24H_REGEX, 'Start time is required.'),
    endTime: z.string().trim().regex(TIME_24H_REGEX, 'End time is required.'),
    description: z.string().trim().min(1, 'Work description is required.').max(1000, 'Too long'),
    notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
  })
  .refine(
    (data) => {
      const [startH, startM] = data.startTime.split(':').map(Number);
      const [endH, endM] = data.endTime.split(':').map(Number);
      return endH * 60 + endM > startH * 60 + startM;
    },
    { message: 'End time must be strictly after start time.', path: ['endTime'] },
  );

type TimesheetEntryFormData = z.infer<typeof timesheetEntrySchema>;

interface TimesheetEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    entry: Omit<TimesheetEntryData, 'id' | 'projectName' | 'hours' | 'status'> & {
      id?: string;
      notes?: string;
    },
  ) => void;
  onDelete?: (id: string) => void;
  entry?: TimesheetEntryData | null;
  projects: ProjectData[];
  preselectedSlot?: { date: string; startTime: string; endTime: string } | null;
  isSaving?: boolean;
  isDeleting?: boolean;
}

export const TimesheetEntryModal: React.FC<TimesheetEntryModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  entry,
  projects,
  preselectedSlot,
  isSaving = false,
  isDeleting = false,
}) => {
  const {
    register,
    control,
    watch,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<TimesheetEntryFormData>({
    resolver: zodResolver(timesheetEntrySchema),
    defaultValues: {
      project: '',
      date: moment().format('YYYY-MM-DD'),
      startTime: '09:00',
      endTime: '17:00',
      description: '',
      notes: '',
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const startTime = watch('startTime');
  const endTime = watch('endTime');

  useEffect(() => {
    if (entry) {
      reset({
        project: entry.projectId,
        date: entry.date,
        startTime: entry.startTime,
        endTime: entry.endTime,
        description: entry.description,
        notes: entry.notes || '',
      });
    } else if (preselectedSlot) {
      reset({
        project: projects[0]?.id || '',
        date: preselectedSlot.date,
        startTime: preselectedSlot.startTime,
        endTime: preselectedSlot.endTime,
        description: '',
        notes: '',
      });
    } else {
      reset({
        project: projects[0]?.id || '',
        date: moment().format('YYYY-MM-DD'),
        startTime: '09:00',
        endTime: '17:00',
        description: '',
        notes: '',
      });
    }
  }, [entry, isOpen, projects, preselectedSlot, reset]);

  const currentUser = getAuthUser();
  const employeeDisplayName = currentUser
    ? `${currentUser.first_name ?? ''} ${currentUser.last_name ?? ''}`.trim() || currentUser.email
    : 'You';
  const isEntryLocked =
    entry?.status === 'SUBMITTED' ||
    entry?.status === 'PENDING_APPROVAL' ||
    entry?.status === 'APPROVED';

  // Recalculate hours dynamically on render
  const totalHours = React.useMemo(() => {
    if (!startTime || !endTime) return 0;

    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (endMinutes <= startMinutes) {
      return 0;
    }

    return (endMinutes - startMinutes) / 60;
  }, [startTime, endTime]);

  const onSubmit = handleSubmit((data) => {
    if (isEntryLocked || isSaving) return;

    onSave({
      id: entry?.id,
      projectId: data.project,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      description: data.description,
      notes: data.notes ?? '',
    });
  });

  const projectOptions = projects.map((p) => ({
    value: p.id,
    label: p.name,
  }));

  const isBusy = isSaving || isDeleting;

  const actions = (
    <>
      {entry && onDelete && !isEntryLocked && (
        <Button
          type="button"
          variant="danger"
          onClick={() => onDelete(entry.id)}
          isLoading={isDeleting}
          disabled={isBusy}
          style={{ marginRight: 'auto' }}
        >
          Delete Log
        </Button>
      )}
      <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
        {isEntryLocked ? 'Close' : 'Cancel'}
      </Button>
      {!isEntryLocked && (
        <Button
          type="submit"
          variant="primary"
          form="timesheet-form"
          isLoading={isSaving}
          disabled={isBusy}
        >
          {entry ? 'Update Log' : 'Save Log'}
        </Button>
      )}
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={
        isEntryLocked
          ? `Timesheet Entry (${entry?.status})`
          : entry
            ? 'Edit Timesheet Entry'
            : 'Add Timesheet Entry'
      }
      maxWidth="500px"
      position="right"
      actions={actions}
    >
      <form id="timesheet-form" onSubmit={onSubmit} className={styles.modalForm}>
        {/* Employee - Read-only */}
        <div className={styles.formRow}>
          <Input
            label="Employee"
            value={employeeDisplayName}
            disabled
            className={styles.readOnlyInput}
          />
        </div>

        {/* Project Select */}
        <div className={styles.formRow}>
          <Controller
            name="project"
            control={control}
            render={({ field }) => (
              <Select
                label="Project *"
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                options={projectOptions}
                placeholder="Select project"
                error={errors.project?.message}
              />
            )}
          />
        </div>

        {/* Date Picker */}
        <div className={styles.formRow}>
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Date"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.date?.message}
              />
            )}
          />
        </div>

        {/* Start and End Time Pickers */}
        <div className={styles.formTimeRow}>
          <div className={styles.timePickerCol}>
            <Controller
              name="startTime"
              control={control}
              render={({ field }) => (
                <TimePicker
                  label="Start Time *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.startTime?.message}
                />
              )}
            />
          </div>
          <div className={styles.timePickerCol}>
            <Controller
              name="endTime"
              control={control}
              render={({ field }) => (
                <TimePicker
                  label="End Time *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.endTime?.message}
                />
              )}
            />
          </div>
        </div>

        {/* Auto-calculated Total Hours - Read-only */}
        <div className={styles.formRow}>
          <Input
            label="Total Hours (Auto-calculated)"
            value={totalHours % 1 === 0 ? `${totalHours} hrs` : `${totalHours.toFixed(2)} hrs`}
            disabled
            className={styles.readOnlyInput}
          />
        </div>

        {/* Task Description */}
        <div className={styles.formRow}>
          <TextArea
            label="Task Description / Work Done *"
            placeholder="Please describe the tasks completed..."
            {...register('description')}
            required
            rows={4}
            error={errors.description?.message}
          />
        </div>

        {/* Notes (Optional) */}
        <div className={styles.formRow}>
          <Input
            label="Notes (Optional)"
            placeholder="Any additional notes or comments..."
            {...register('notes')}
            error={errors.notes?.message}
          />
        </div>
      </form>
    </Dialog>
  );
};
