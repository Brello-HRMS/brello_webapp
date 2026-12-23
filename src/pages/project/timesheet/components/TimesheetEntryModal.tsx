import React, { useEffect, useMemo } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import moment from 'moment';
import { z } from 'zod';

import { Dialog, Button } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/ui/Select/Select';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { TimePicker } from '../../../../components/common/TimePicker/TimePicker';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { TIME_24H_REGEX } from '../../../../utils/validation';
import {
  isLockedTimesheetStatus,
  timesheetStatusLabel,
} from '../../../../features/project/utils/timesheetStatus';
import styles from '../TimesheetPage.module.scss';

import type { ProjectData, TimesheetEntryData } from './ProjectHoursTable';

const LAST_TIMESHEET_PROJECT_KEY = 'brello_timesheet_last_project';
const DEFAULT_START = '09:00';
const MINUTES_PER_DAY = 24 * 60;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Accepts "2", "2.5", "2,5" or "2:30". Returns minutes, or null if invalid. */
const parseHoursInput = (value: string): number | null => {
  const v = value.trim().replace(',', '.');
  if (!v) return null;
  const hm = /^(\d{1,2}):([0-5]\d)$/.exec(v);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(Number(v) * 60);
};

const formatHours = (minutes: number) => {
  const h = minutes / 60;
  return h % 1 === 0 ? String(h) : h.toFixed(2).replace(/0$/, '');
};

const timesheetEntrySchema = z
  .object({
    project: z.string().trim().min(1, 'Choose a project.'),
    date: z.string().trim().min(1, 'Date is required.'),
    useTimes: z.boolean(),
    hours: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    description: z.string().trim().min(1, 'Describe the work done.').max(1000, 'Too long'),
    notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional(),
    submitNow: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.useTimes) {
      if (!TIME_24H_REGEX.test(data.startTime)) {
        ctx.addIssue({ code: 'custom', message: 'Start time is required.', path: ['startTime'] });
        return;
      }
      if (!TIME_24H_REGEX.test(data.endTime)) {
        ctx.addIssue({ code: 'custom', message: 'End time is required.', path: ['endTime'] });
        return;
      }
      if (toMinutes(data.endTime) <= toMinutes(data.startTime)) {
        ctx.addIssue({
          code: 'custom',
          message: 'End time must be after start time.',
          path: ['endTime'],
        });
      }
      return;
    }
    const minutes = parseHoursInput(data.hours);
    if (minutes == null || minutes <= 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter hours, e.g. 2.5 or 2:30.',
        path: ['hours'],
      });
    } else if (minutes > MINUTES_PER_DAY) {
      ctx.addIssue({ code: 'custom', message: 'That is more than a day.', path: ['hours'] });
    }
  });

type TimesheetEntryFormData = z.infer<typeof timesheetEntrySchema>;

export interface TimesheetEntryFormResult {
  id?: string;
  projectId: string;
  date: string;
  /** Set with endTime for a timed entry; both missing for an hours-only entry */
  startTime?: string;
  endTime?: string;
  /** Duration in hours for an hours-only entry, e.g. 2.5 */
  hours?: number;
  description: string;
  notes?: string;
  /** Send for approval straight after saving. */
  submitNow: boolean;
}

interface TimesheetEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (entry: TimesheetEntryFormResult) => void;
  onDelete?: (id: string) => void;
  entry?: TimesheetEntryData | null;
  projects: ProjectData[];
  /** Existing entries, used to suggest a start time when switching to start/end times. */
  entries?: TimesheetEntryData[];
  preselectedSlot?: { date: string; startTime: string; endTime: string } | null;
  isSaving?: boolean;
  isDeleting?: boolean;
}

const rememberedProject = (projects: ProjectData[]) => {
  const last = localStorage.getItem(LAST_TIMESHEET_PROJECT_KEY);
  return projects.find((p) => p.id === last)?.id ?? projects[0]?.id ?? '';
};

export const TimesheetEntryModal: React.FC<TimesheetEntryModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  entry,
  projects,
  entries = [],
  preselectedSlot,
  isSaving = false,
  isDeleting = false,
}) => {
  const {
    register,
    control,
    reset,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<TimesheetEntryFormData>({
    resolver: zodResolver(timesheetEntrySchema),
    defaultValues: {
      project: '',
      date: moment().format('YYYY-MM-DD'),
      useTimes: false,
      hours: '',
      startTime: DEFAULT_START,
      endTime: '17:00',
      description: '',
      notes: '',
      submitNow: true,
    },
  });

  const useTimes = useWatch({ control, name: 'useTimes' });
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useWatch({ control, name: 'endTime' });
  const date = useWatch({ control, name: 'date' });
  const submitNow = useWatch({ control, name: 'submitNow' });

  useEffect(() => {
    if (!isOpen) return;
    if (entry) {
      // Timed entries open with their times; hours-only entries with hours
      const hasTimes = Boolean(entry.startTime && entry.endTime);
      reset({
        project: entry.projectId,
        date: entry.date,
        useTimes: hasTimes,
        hours: formatHours(Math.round(entry.hours * 60)),
        startTime: entry.startTime || DEFAULT_START,
        endTime: entry.endTime || '17:00',
        description: entry.description,
        notes: entry.notes || '',
        submitNow: entry.status === 'REJECTED',
      });
    } else if (preselectedSlot) {
      const isAllDay =
        preselectedSlot.startTime === DEFAULT_START && preselectedSlot.endTime === '17:00';
      reset({
        project: rememberedProject(projects),
        date: preselectedSlot.date,
        // A dragged time range on the week/day view keeps its times.
        useTimes: !isAllDay,
        hours: isAllDay
          ? ''
          : formatHours(toMinutes(preselectedSlot.endTime) - toMinutes(preselectedSlot.startTime)),
        startTime: preselectedSlot.startTime,
        endTime: preselectedSlot.endTime,
        description: '',
        notes: '',
        submitNow: true,
      });
    } else {
      reset({
        project: rememberedProject(projects),
        date: moment().format('YYYY-MM-DD'),
        useTimes: false,
        hours: '',
        startTime: DEFAULT_START,
        endTime: '17:00',
        description: '',
        notes: '',
        submitNow: true,
      });
    }
  }, [entry, isOpen, projects, preselectedSlot, reset]);

  const isEntryLocked = isLockedTimesheetStatus(entry?.status);

  /** Suggested start when switching to times: the old start, or after the day's last timed entry. */
  const autoStart = useMemo(() => {
    if (entry?.startTime && entry.date === date) return entry.startTime;
    const sameDay = entries.filter((e) => e.date === date && e.id !== entry?.id && e.endTime);
    if (sameDay.length === 0) return DEFAULT_START;
    const lastEnd = Math.max(...sameDay.map((e) => toMinutes(e.endTime)));
    return toHHMM(Math.max(lastEnd, toMinutes(DEFAULT_START)));
  }, [entries, date, entry]);

  const timedMinutes = useMemo(() => {
    if (!TIME_24H_REGEX.test(startTime) || !TIME_24H_REGEX.test(endTime)) return 0;
    return Math.max(0, toMinutes(endTime) - toMinutes(startTime));
  }, [startTime, endTime]);

  const onSubmit = handleSubmit((data) => {
    if (isEntryLocked || isSaving) return;

    // Hours go to the server as they are; no made-up start and end times
    const span = data.useTimes
      ? { startTime: data.startTime, endTime: data.endTime }
      : { hours: (parseHoursInput(data.hours) ?? 0) / 60 };

    localStorage.setItem(LAST_TIMESHEET_PROJECT_KEY, data.project);
    onSave({
      id: entry?.id,
      projectId: data.project,
      date: data.date,
      ...span,
      description: data.description,
      notes: data.notes ?? '',
      submitNow: data.submitNow,
    });
  });

  const projectOptions = projects.map((p) => ({ value: p.id, label: p.name }));
  const isBusy = isSaving || isDeleting;
  const canSubmitForApproval = !entry || entry.status === 'DRAFT' || entry.status === 'REJECTED';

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
          Delete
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
          {submitNow && canSubmitForApproval ? 'Save and submit' : 'Save'}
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
          ? `Time entry · ${timesheetStatusLabel(entry?.status)}`
          : entry
            ? 'Edit time entry'
            : 'Log time'
      }
      maxWidth="500px"
      position="right"
      actions={actions}
    >
      <form id="timesheet-form" onSubmit={onSubmit} className={styles.modalForm}>
        <fieldset disabled={isEntryLocked} className={styles.modalFieldset}>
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

          <div className={styles.formTimeRow}>
            <div className={styles.timePickerCol}>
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
            <div className={styles.timePickerCol}>
              {useTimes ? (
                <Input
                  label="Hours"
                  value={formatHours(timedMinutes)}
                  disabled
                  className={styles.readOnlyInput}
                />
              ) : (
                <Input
                  label="Hours *"
                  placeholder="e.g. 2.5 or 2:30"
                  inputMode="decimal"
                  {...register('hours')}
                  error={errors.hours?.message}
                />
              )}
            </div>
          </div>

          <button
            type="button"
            className={styles.linkToggle}
            onClick={() => {
              if (!useTimes) {
                // Seed the pickers from the hours typed so far.
                const minutes = parseHoursInput(getValues('hours')) ?? 60;
                setValue('startTime', autoStart);
                setValue(
                  'endTime',
                  toHHMM(Math.min(MINUTES_PER_DAY - 1, toMinutes(autoStart) + minutes)),
                );
              } else {
                setValue('hours', formatHours(timedMinutes));
              }
              setValue('useTimes', !useTimes);
            }}
          >
            {useTimes ? 'Just enter hours' : 'Set start and end time'}
          </button>

          {useTimes && (
            <div className={styles.formTimeRow}>
              <div className={styles.timePickerCol}>
                <Controller
                  name="startTime"
                  control={control}
                  render={({ field }) => (
                    <TimePicker
                      label="Start time *"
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
                      label="End time *"
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.endTime?.message}
                    />
                  )}
                />
              </div>
            </div>
          )}

          <div className={styles.formRow}>
            <TextArea
              label="Work done *"
              placeholder="What did you work on?"
              {...register('description')}
              required
              rows={3}
              error={errors.description?.message}
            />
          </div>

          <div className={styles.formRow}>
            <Input
              label="Notes (optional)"
              placeholder="Anything your approver should know"
              {...register('notes')}
              error={errors.notes?.message}
            />
          </div>

          {canSubmitForApproval && !isEntryLocked && (
            <label className={styles.submitToggle}>
              <input type="checkbox" {...register('submitNow')} />
              <span>
                Submit for approval
                <span className={styles.submitHint}>
                  Untick to keep it as a draft and submit later.
                </span>
              </span>
            </label>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
};
