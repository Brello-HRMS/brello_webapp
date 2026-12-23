import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import {
  Dialog,
  Button,
  MultiSelect,
  TimePicker,
  ToggleButton,
} from '../../../../components/common';
import { LocationPickerMap } from '../../../../components/common/LocationPickerMap/LocationPickerMap';
import { Input } from '../../../../components/ui/Input/Input';
import { useDepartments } from '../../../department/hooks/useDepartments';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { AdvancedSection } from '../../components/AdvancedSection';
import { hoursBetween } from '../../utils/attendanceFormat';
import {
  attendancePolicySchema,
  type AttendancePolicyFormData,
} from '../../validation/attendanceSchemas';
import { useAttendancePolicy } from '../hooks/useAttendancePolicy';
import { useAssignments } from '../hooks/useAssignments';
import { useRules } from '../hooks/useRules';
import { useShifts } from '../hooks/useShifts';
import { useWeeklyOffs } from '../hooks/useWeeklyOffs';

import styles from './AttendancePolicyDrawer.module.scss';

import type { IRule, IShift, IWeeklyOff } from '../types/setupTypes';

interface AttendancePolicyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Edit this policy; omit to create a new one. */
  rule?: IRule | null;
}

type SaturdayRule = AttendancePolicyFormData['saturday_rule'];

const WEEK_DAYS = [
  { id: 'Monday', label: 'Mon' },
  { id: 'Tuesday', label: 'Tue' },
  { id: 'Wednesday', label: 'Wed' },
  { id: 'Thursday', label: 'Thu' },
  { id: 'Friday', label: 'Fri' },
  { id: 'Sunday', label: 'Sun' },
];

const SATURDAY_OPTIONS: { value: SaturdayRule; label: string }[] = [
  { value: 'ALL_OFF', label: 'All off' },
  { value: 'ALL_WORKING', label: 'All working' },
  { value: 'ODD_OFF', label: '1st, 3rd & 5th off' },
  { value: 'EVEN_OFF', label: '2nd & 4th off' },
  { value: 'CUSTOM', label: 'Custom' },
];

const WEEK_LABELS = ['1st', '2nd', '3rd', '4th', '5th'];

/** The suggested starting point: 9–6, Monday to Friday, Saturday and Sunday off. */
const DEFAULT_VALUES: AttendancePolicyFormData = {
  name: 'Standard',
  start_time: '09:00',
  end_time: '18:00',
  working_days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  saturday_rule: 'ALL_OFF',
  saturday_off_weeks: [],
  department_ids: [],
  employee_ids: [],
  late_grace_minutes: 15,
  full_day_hours: 9,
  half_day_hours: 4.5,
  auto_checkout_time: '',
  overtime_after_hours: 9,
  overtime_multiplier: 1.5,
  require_geo_fencing: false,
  allow_multiple_checkins: false,
  geo_fence: undefined,
};

const toTitleCase = (d: string) => d.charAt(0).toUpperCase() + d.slice(1).toLowerCase();

const valuesFromRecords = (
  rule: IRule,
  shift?: IShift,
  weeklyOff?: IWeeklyOff,
): AttendancePolicyFormData => {
  const offDays = new Set((weeklyOff?.days ?? []).map(toTitleCase));
  const saturdayRule: SaturdayRule =
    (weeklyOff?.saturday_rule as SaturdayRule | undefined) ??
    (offDays.has('Saturday') ? 'ALL_OFF' : 'ALL_WORKING');
  const start = shift?.start_time?.slice(0, 5) ?? DEFAULT_VALUES.start_time;
  const end = shift?.end_time?.slice(0, 5) ?? DEFAULT_VALUES.end_time;
  return {
    ...DEFAULT_VALUES,
    name: rule.name,
    start_time: start,
    end_time: end,
    working_days: weeklyOff
      ? WEEK_DAYS.map((d) => d.id).filter((d) => !offDays.has(d))
      : DEFAULT_VALUES.working_days,
    saturday_rule: saturdayRule,
    saturday_off_weeks: weeklyOff?.saturday_off_weeks ?? [],
    late_grace_minutes: shift?.late_grace_minutes ?? DEFAULT_VALUES.late_grace_minutes,
    full_day_hours: Number(shift?.full_day_hours ?? hoursBetween(start, end)),
    half_day_hours: Number(shift?.half_day_hours ?? hoursBetween(start, end) / 2),
    auto_checkout_time: shift?.auto_checkout_time?.slice(0, 5) ?? '',
    overtime_after_hours: Number(rule.overtime_after_hours ?? DEFAULT_VALUES.overtime_after_hours),
    overtime_multiplier: Number(rule.overtime_multiplier ?? DEFAULT_VALUES.overtime_multiplier),
    require_geo_fencing: rule.require_geo_fencing ?? false,
    allow_multiple_checkins: rule.allow_multiple_checkins ?? false,
    geo_fence: rule.geo_fence
      ? {
          office_name: rule.geo_fence.office_name ?? '',
          latitude: Number(rule.geo_fence.latitude),
          longitude: Number(rule.geo_fence.longitude),
          radius_meters: Number(rule.geo_fence.radius_meters ?? 100),
        }
      : undefined,
  };
};

/**
 * Create or edit an attendance policy in one place: working hours, weekly offs,
 * check-in rules and who it applies to.
 */
export const AttendancePolicyDrawer: React.FC<AttendancePolicyDrawerProps> = ({
  isOpen,
  onClose,
  rule,
}) => {
  const isEditing = !!rule;
  const { shifts } = useShifts();
  const { weeklyOffs } = useWeeklyOffs();
  const { rules } = useRules();
  const { assignedDeptIds, assignedEmpIds } = useAssignments(rule?.id ?? '');
  const { createPolicy, updatePolicy, isSaving } = useAttendancePolicy();

  const { data: deptResponse, isLoading: isDepartmentsLoading } = useDepartments(
    { limit: 200 },
    { enabled: isOpen },
  );
  const { data: empResponse, isLoading: isEmployeesLoading } = useEmployeesDropdown({
    enabled: isOpen,
  });
  const deptData = deptResponse?.data?.data;
  const empData = empResponse?.data;
  const departments = useMemo(() => (Array.isArray(deptData) ? deptData : []), [deptData]);
  const employees = useMemo(() => (Array.isArray(empData) ? empData : []), [empData]);

  const shift = rule ? shifts.find((s) => s.id === rule.shift_id) : undefined;
  const weeklyOff = rule ? weeklyOffs.find((w) => w.id === rule.weekly_off_id) : undefined;

  // Other policies that share this shift / weekly off are affected by edits too
  const sharedCount = rule
    ? rules.filter(
        (r) =>
          r.id !== rule.id &&
          (r.shift_id === rule.shift_id || r.weekly_off_id === rule.weekly_off_id),
      ).length
    : 0;

  const initialValues = useMemo(
    () => (rule ? valuesFromRecords(rule, shift, weeklyOff) : DEFAULT_VALUES),
    [rule, shift, weeklyOff],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getFieldState,
    formState: { errors },
  } = useForm<AttendancePolicyFormData>({
    resolver: zodResolver(attendancePolicySchema),
    defaultValues: initialValues,
  });

  // Already-assigned departments / employees the user chose to take off this policy
  const [removedDeptIds, setRemovedDeptIds] = useState<string[]>([]);
  const [removedEmpIds, setRemovedEmpIds] = useState<string[]>([]);

  // Times the form was last loaded with; derived hours only follow changes made after that
  const lastTimes = useRef('');
  useEffect(() => {
    if (!isOpen) return;
    reset(initialValues);
    lastTimes.current = `${initialValues.start_time}-${initialValues.end_time}`;
  }, [isOpen, initialValues, reset]);

  const startTime = useWatch({ control, name: 'start_time' });
  const endTime = useWatch({ control, name: 'end_time' });
  const workingDays = useWatch({ control, name: 'working_days' });
  const saturdayRule = useWatch({ control, name: 'saturday_rule' });
  const saturdayOffWeeks = useWatch({ control, name: 'saturday_off_weeks' });
  const fullDayHours = useWatch({ control, name: 'full_day_hours' });
  const halfDayHours = useWatch({ control, name: 'half_day_hours' });
  const graceMinutes = useWatch({ control, name: 'late_grace_minutes' });
  const requireGeoFencing = useWatch({ control, name: 'require_geo_fencing' });
  const isNightShift = !!startTime && !!endTime && endTime < startTime;

  // Full-day hours follow the shift length unless the user changed them
  useEffect(() => {
    const key = `${startTime}-${endTime}`;
    if (!isOpen || !startTime || !endTime || startTime === endTime) return;
    if (lastTimes.current === key) return;
    lastTimes.current = key;
    const derived = hoursBetween(startTime, endTime);
    if (!getFieldState('full_day_hours').isDirty) setValue('full_day_hours', derived);
    if (!getFieldState('half_day_hours').isDirty) {
      setValue('half_day_hours', Math.round((derived / 2) * 100) / 100);
    }
    if (!getFieldState('overtime_after_hours').isDirty) {
      setValue('overtime_after_hours', derived);
    }
  }, [isOpen, startTime, endTime, getFieldState, setValue]);

  const toggleDay = (id: string) => {
    const next = workingDays.includes(id)
      ? workingDays.filter((d) => d !== id)
      : [...workingDays, id];
    setValue('working_days', next, { shouldValidate: true, shouldDirty: true });
  };

  const toggleSaturdayWeek = (week: number) => {
    const next = saturdayOffWeeks.includes(week)
      ? saturdayOffWeeks.filter((w) => w !== week)
      : [...saturdayOffWeeks, week].sort((a, b) => a - b);
    setValue('saturday_off_weeks', next, { shouldValidate: true, shouldDirty: true });
  };

  const deptOptions = departments
    .filter((d) => !assignedDeptIds.includes(d.id))
    .map((d) => ({ label: d.name, value: d.id }));
  const empOptions = employees
    .filter((e) => !assignedEmpIds.includes(e.id))
    .map((e) => ({ label: e.name, value: e.id }));
  const assigned = [
    ...departments
      .filter((d) => assignedDeptIds.includes(d.id))
      .map((d) => ({ id: d.id, name: d.name, kind: 'department' as const })),
    ...employees
      .filter((e) => assignedEmpIds.includes(e.id))
      .map((e) => ({ id: e.id, name: e.name, kind: 'employee' as const })),
  ];
  const removedCount = removedDeptIds.length + removedEmpIds.length;
  const keptAssigned = assigned.filter((a) =>
    a.kind === 'department' ? !removedDeptIds.includes(a.id) : !removedEmpIds.includes(a.id),
  );
  // Pending removals are discarded whenever the drawer closes
  const handleClose = () => {
    setRemovedDeptIds([]);
    setRemovedEmpIds([]);
    onClose();
  };

  const removeAssigned = (item: (typeof assigned)[number]) => {
    if (item.kind === 'department') setRemovedDeptIds((ids) => [...ids, item.id]);
    else setRemovedEmpIds((ids) => [...ids, item.id]);
  };

  const onSubmit = handleSubmit(async (data) => {
    const input = {
      shift: {
        name: data.name,
        start_time: data.start_time,
        end_time: data.end_time,
        is_night_shift: data.end_time < data.start_time,
        late_grace_minutes: data.late_grace_minutes,
        auto_checkout_time: data.auto_checkout_time || undefined,
        full_day_hours: data.full_day_hours,
        half_day_hours: data.half_day_hours,
      },
      weeklyOff: {
        name: data.name,
        working_days: data.working_days,
        saturday_rule: data.saturday_rule,
        saturday_off_weeks: data.saturday_rule === 'CUSTOM' ? data.saturday_off_weeks : undefined,
      },
      rule: {
        name: data.name,
        overtime_after_hours: data.overtime_after_hours,
        overtime_multiplier: data.overtime_multiplier,
        require_geo_fencing: data.require_geo_fencing,
        allow_multiple_checkins: data.allow_multiple_checkins,
        geo_fence: data.require_geo_fencing ? data.geo_fence : undefined,
      },
      departmentIds: data.department_ids,
      employeeIds: data.employee_ids,
      removeDepartmentIds: removedDeptIds,
      removeEmployeeIds: removedEmpIds,
    };
    try {
      if (rule) {
        await updatePolicy({ rule, input });
      } else {
        await createPolicy(input);
      }
      handleClose();
    } catch {
      // toast shown by the hook
    }
  });

  const advancedErrors =
    !!errors.late_grace_minutes ||
    !!errors.full_day_hours ||
    !!errors.half_day_hours ||
    !!errors.auto_checkout_time ||
    !!errors.overtime_after_hours ||
    !!errors.overtime_multiplier ||
    !!errors.geo_fence;

  const actions = (
    <>
      <Button variant="secondary" onClick={handleClose} style={{ flex: 1 }} disabled={isSaving}>
        Cancel
      </Button>
      <Button variant="primary" onClick={onSubmit} style={{ flex: 1 }} disabled={isSaving}>
        {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create policy'}
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      title={isEditing ? 'Edit attendance policy' : 'New attendance policy'}
      description={
        isEditing
          ? undefined
          : 'Working hours, days off and who it applies to. Start from the suggestion below or change what you need.'
      }
      position="right"
      maxWidth="520px"
      actions={actions}
    >
      <div className={styles.body}>
        {sharedCount > 0 && (
          <p className={styles.notice}>
            The hours or days off here are also used by {sharedCount} other{' '}
            {sharedCount === 1 ? 'policy' : 'policies'}. Changes apply to them too.
          </p>
        )}

        <Input
          label="Policy name"
          placeholder="e.g., Standard"
          required
          error={errors.name?.message}
          {...register('name')}
        />

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Working hours</h3>
          <div className={styles.row}>
            <Controller
              name="start_time"
              control={control}
              render={({ field }) => (
                <TimePicker
                  label="Starts at"
                  required
                  value={field.value}
                  onChange={field.onChange}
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
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.end_time?.message}
                />
              )}
            />
          </div>
          <p className={styles.hint}>
            Full day = {fullDayHours} h · late after {graceMinutes || 0} min
          </p>
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Working days</h3>
          <div className={styles.chips} role="group" aria-label="Working days">
            {WEEK_DAYS.map((day) => (
              <button
                key={day.id}
                type="button"
                aria-pressed={workingDays.includes(day.id)}
                className={`${styles.chip} ${workingDays.includes(day.id) ? styles.chipActive : ''}`}
                onClick={() => toggleDay(day.id)}
              >
                {day.label}
              </button>
            ))}
          </div>
          {errors.working_days?.message && (
            <p className={styles.errorText}>{errors.working_days.message}</p>
          )}

          <span className={styles.label}>Saturdays</span>
          <div className={styles.chips} role="radiogroup" aria-label="Saturdays">
            {SATURDAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={saturdayRule === opt.value}
                className={`${styles.chip} ${saturdayRule === opt.value ? styles.chipActive : ''}`}
                onClick={() =>
                  setValue('saturday_rule', opt.value, { shouldValidate: true, shouldDirty: true })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
          {saturdayRule === 'CUSTOM' && (
            <>
              <span className={styles.hint}>Which Saturdays are off?</span>
              <div className={styles.chips}>
                {WEEK_LABELS.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={saturdayOffWeeks.includes(i + 1)}
                    className={`${styles.chip} ${saturdayOffWeeks.includes(i + 1) ? styles.chipActive : ''}`}
                    onClick={() => toggleSaturdayWeek(i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {errors.saturday_off_weeks?.message && (
                <p className={styles.errorText}>{errors.saturday_off_weeks.message}</p>
              )}
            </>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Applies to</h3>
          {rule?.is_default && (
            <p className={styles.hint}>
              Default policy — it also covers everyone who isn&apos;t on another policy, including
              new joiners.
            </p>
          )}
          {keptAssigned.length > 0 && (
            <ul className={styles.assignedList} aria-label="Currently applies to">
              {keptAssigned.map((item) => (
                <li key={`${item.kind}-${item.id}`} className={styles.assignedChip}>
                  <span>
                    {item.name}
                    {item.kind === 'department' && (
                      <span className={styles.assignedKind}> · department</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className={styles.assignedRemove}
                    aria-label={`Remove ${item.name} from this policy`}
                    onClick={() => removeAssigned(item)}
                  >
                    <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {removedCount > 0 && (
            <p className={styles.hint}>
              {removedCount} will be removed when you save
              {rule?.is_default ? '' : ' — they move to the default policy'}.{' '}
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => {
                  setRemovedDeptIds([]);
                  setRemovedEmpIds([]);
                }}
              >
                Keep them
              </button>
            </p>
          )}
          <Controller
            name="department_ids"
            control={control}
            render={({ field }) => (
              <MultiSelect
                label={assigned.length > 0 ? 'Add departments' : 'Departments'}
                options={deptOptions}
                value={field.value}
                onChange={(v) => field.onChange(v.map(String))}
                placeholder={isDepartmentsLoading ? 'Loading...' : 'Select departments'}
                disabled={isDepartmentsLoading}
              />
            )}
          />
          <Controller
            name="employee_ids"
            control={control}
            render={({ field }) => (
              <MultiSelect
                label={assigned.length > 0 ? 'Add employees' : 'Employees'}
                options={empOptions}
                value={field.value}
                onChange={(v) => field.onChange(v.map(String))}
                placeholder={isEmployeesLoading ? 'Loading...' : 'Select employees'}
                disabled={isEmployeesLoading}
              />
            )}
          />
          <p className={styles.hint}>Anyone you add here moves off the policy they had before.</p>
        </section>

        <AdvancedSection
          defaultOpen={advancedErrors}
          summary={`Half day ${halfDayHours} h · overtime and location rules`}
        >
          <div className={styles.row}>
            <Input
              label="Late after (minutes)"
              type="number"
              error={errors.late_grace_minutes?.message}
              {...register('late_grace_minutes', { valueAsNumber: true })}
            />
            <Controller
              name="auto_checkout_time"
              control={control}
              render={({ field }) => (
                <TimePicker
                  label="Auto check-out at"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  error={errors.auto_checkout_time?.message}
                />
              )}
            />
          </div>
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
          <div className={styles.row}>
            <Input
              label="Overtime after (hours)"
              type="number"
              error={errors.overtime_after_hours?.message}
              {...register('overtime_after_hours', { valueAsNumber: true })}
            />
            <Input
              label="Overtime pay multiplier"
              type="number"
              error={errors.overtime_multiplier?.message}
              {...register('overtime_multiplier', { valueAsNumber: true })}
            />
          </div>
          <div className={styles.toggleRow}>
            <span>Allow several check-ins a day</span>
            <Controller
              name="allow_multiple_checkins"
              control={control}
              render={({ field }) => (
                <ToggleButton checked={field.value} onChange={field.onChange} />
              )}
            />
          </div>
          <div className={styles.toggleRow}>
            <span>Require check-in at the office location</span>
            <Controller
              name="require_geo_fencing"
              control={control}
              render={({ field }) => (
                <ToggleButton checked={field.value} onChange={field.onChange} />
              )}
            />
          </div>
          {requireGeoFencing && (
            <div className={styles.geoPanel}>
              <Controller
                name="geo_fence"
                control={control}
                render={({ field }) => (
                  <LocationPickerMap
                    value={field.value}
                    onChange={(loc) =>
                      field.onChange({
                        office_name: loc.office_name,
                        latitude: loc.latitude,
                        longitude: loc.longitude,
                        radius_meters: loc.radius_meters,
                      })
                    }
                    showRadius
                  />
                )}
              />
              {(errors.geo_fence?.message || errors.geo_fence?.office_name?.message) && (
                <p className={styles.errorText}>
                  {errors.geo_fence?.message || errors.geo_fence?.office_name?.message}
                </p>
              )}
            </div>
          )}
        </AdvancedSection>
      </div>
    </Dialog>
  );
};

export default AttendancePolicyDrawer;
