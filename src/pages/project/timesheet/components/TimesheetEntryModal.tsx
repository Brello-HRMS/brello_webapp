import React, { useState, useEffect } from 'react';
import moment from 'moment';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/ui/Select/Select';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { TimePicker } from '../../../../components/common/TimePicker/TimePicker';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { getAuthUser } from '../../../../utils/authUtils';
import { TIME_24H_REGEX, zodErrorsToFieldMap } from '../../../../utils/validation';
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
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(() => moment().format('YYYY-MM-DD'));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (entry) {
      setProjectId(entry.projectId);
      setDate(entry.date);
      setStartTime(entry.startTime);
      setEndTime(entry.endTime);
      setDescription(entry.description);
      setNotes(entry.notes || '');
      setErrors({});
    } else if (preselectedSlot) {
      setProjectId(projects[0]?.id || '');
      setDate(preselectedSlot.date);
      setStartTime(preselectedSlot.startTime);
      setEndTime(preselectedSlot.endTime);
      setDescription('');
      setNotes('');
      setErrors({});
    } else {
      setProjectId(projects[0]?.id || '');
      setDate(moment().format('YYYY-MM-DD'));
      setStartTime('09:00');
      setEndTime('17:00');
      setDescription('');
      setNotes('');
      setErrors({});
    }
  }, [entry, isOpen, projects, preselectedSlot]);
  /* eslint-enable react-hooks/set-state-in-effect */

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEntryLocked || isSaving) return;

    const parsed = timesheetEntrySchema.safeParse({
      project: projectId,
      date,
      startTime,
      endTime,
      description,
      notes,
    });

    if (!parsed.success) {
      setErrors(zodErrorsToFieldMap(parsed.error));
      return;
    }

    setErrors({});
    onSave({
      id: entry?.id,
      projectId: parsed.data.project,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      description: parsed.data.description,
      notes: parsed.data.notes ?? '',
    });
  };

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
      <form id="timesheet-form" onSubmit={handleSubmit} className={styles.modalForm}>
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
          <Select
            label="Project *"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            options={projectOptions}
            placeholder="Select project"
            error={errors.project}
          />
        </div>

        {/* Date Picker */}
        <div className={styles.formRow}>
          <DatePicker
            label="Date"
            required
            value={date}
            onChange={(newDate) => setDate(newDate)}
            error={errors.date}
          />
        </div>

        {/* Start and End Time Pickers */}
        <div className={styles.formTimeRow}>
          <div className={styles.timePickerCol}>
            <TimePicker
              label="Start Time *"
              value={startTime}
              onChange={(time) => setStartTime(time)}
              error={errors.startTime}
            />
          </div>
          <div className={styles.timePickerCol}>
            <TimePicker
              label="End Time *"
              value={endTime}
              onChange={(time) => setEndTime(time)}
              error={errors.endTime}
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
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={4}
            error={errors.description}
          />
        </div>

        {/* Notes (Optional) */}
        <div className={styles.formRow}>
          <Input
            label="Notes (Optional)"
            placeholder="Any additional notes or comments..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Dialog>
  );
};
