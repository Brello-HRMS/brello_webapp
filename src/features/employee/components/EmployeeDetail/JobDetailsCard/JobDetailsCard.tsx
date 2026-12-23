import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Select } from '../../../../../components/common';
import { DatePicker } from '../../../../../components/ui/DatePicker/DatePicker';
import { useDepartments } from '../../../../department/hooks/useDepartments';
import { useDesignations } from '../../../../designation/hooks/useDesignations';
import { useEmployeeDropdown } from '../../../hooks/useEmployeeDropdown';
import { useEmployeeMutations } from '../../../hooks/useEmployeeMutations';
import { ManagerSelect } from '../../ManagerSelect/ManagerSelect';
import { FormActions, InfoRows, SectionCard } from '../../ProfileSections/SectionCard';
import { jobDetailsSchema, type JobDetailsValues } from '../../../validation/employeeSchemas';
import { EmploymentType, WorkLocation } from '../../../types/employeeType';
import { Status } from '../../../../../types/common';
import sectionStyles from '../../ProfileSections/ProfileSections.module.scss';

import type { EmployeeDetail } from '../../../types/employeeType';

const EMPLOYMENT_TYPE_OPTIONS = [
  { label: 'Full-time', value: EmploymentType.FULL_TIME },
  { label: 'Part-time', value: EmploymentType.PART_TIME },
  { label: 'Contract', value: EmploymentType.CONTRACT },
  { label: 'Internship', value: EmploymentType.INTERNSHIP },
];

const WORK_LOCATION_OPTIONS = [
  { label: 'On-site', value: WorkLocation.ONSITE },
  { label: 'Remote', value: WorkLocation.REMOTE },
  { label: 'Hybrid', value: WorkLocation.HYBRID },
];

const PROBATION_OPTIONS = [
  { label: 'No probation', value: 'none' },
  { label: '3 months', value: '3 Months' },
  { label: '6 months', value: '6 Months' },
];

const labelOf = (options: Array<{ label: string; value: string }>, v?: string | null) =>
  (v && options.find((o) => o.value === v)?.label) || v || '—';

const formatDate = (v?: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
};

interface JobDetailsCardProps {
  employee: EmployeeDetail;
  canEdit: boolean;
  /** Changes whenever something outside asks this card to open its editor */
  editSignal?: number;
}

/** Department, designation, manager and terms of employment — editable in place. */
export const JobDetailsCard: React.FC<JobDetailsCardProps> = ({
  employee,
  canEdit,
  editSignal = 0,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const { updateJob } = useEmployeeMutations(employee.id);
  const { data: dropdown } = useEmployeeDropdown();
  const profile = employee.profile;

  const defaults = useMemo<JobDetailsValues>(
    () => ({
      departmentId: employee.departmentId ?? employee.department?.id ?? '',
      designationId: employee.designationId ?? employee.designation?.id ?? '',
      reportsTo: employee.reportsTo ?? '',
      joiningDate: profile?.joiningDate?.slice(0, 10) ?? '',
      employmentType: profile?.employmentType ?? '',
      workLocation: profile?.workLocation ?? profile?.workModel ?? '',
      probationPeriod: profile?.probationPeriod ?? '',
      notes: '',
    }),
    [employee, profile],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<JobDetailsValues>({
    resolver: zodResolver(jobDetailsSchema),
    defaultValues: defaults,
  });

  const departmentId = watch('departmentId');
  const { data: departmentsRes } = useDepartments(
    { status: Status.ACTIVE, limit: 200 },
    { enabled: isEditing },
  );
  const { data: designationsRes } = useDesignations(
    { status: Status.ACTIVE, department_id: departmentId || undefined },
    { enabled: isEditing && !!departmentId },
  );

  const startEditing = () => {
    reset(defaults);
    setIsEditing(true);
  };

  // The page header's "Edit" opens this card
  useEffect(() => {
    if (editSignal > 0 && canEdit) {
      reset(defaults);
      setIsEditing(true);
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // Only react to new signals, not to data refreshes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editSignal]);

  const onSubmit = (v: JobDetailsValues) => {
    updateJob.mutate(
      {
        departmentId: v.departmentId,
        designationId: v.designationId,
        reportsTo: v.reportsTo || undefined,
        joiningDate: v.joiningDate,
        // The UI keeps one date; the API stores two
        employmentDate: v.joiningDate,
        employmentType: v.employmentType || undefined,
        workLocation: v.workLocation || undefined,
        probationPeriod: v.probationPeriod || undefined,
        notes: v.notes || undefined,
      },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  const managerName =
    (
      (Array.isArray(dropdown?.data) ? dropdown.data : []) as Array<{ id: string; name: string }>
    ).find((e) => e.id === employee.reportsTo)?.name ?? (employee.reportsTo ? '—' : 'No manager');

  return (
    <SectionCard
      ref={cardRef}
      title="Job details"
      onEdit={canEdit && !isEditing ? startEditing : undefined}
    >
      {isEditing ? (
        <form className={sectionStyles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className={sectionStyles.formRow}>
            <Controller
              name="departmentId"
              control={control}
              render={({ field }) => (
                <Select
                  label="Department"
                  required
                  options={(departmentsRes?.data?.data ?? []).map((d) => ({
                    label: d.name,
                    value: d.id,
                  }))}
                  value={field.value}
                  onChange={(v) => {
                    field.onChange(String(v));
                    setValue('designationId', '');
                  }}
                  placeholder={employee.department?.name ?? 'Select department'}
                  error={errors.departmentId?.message}
                />
              )}
            />
            <Controller
              name="designationId"
              control={control}
              render={({ field }) => (
                <Select
                  label="Designation"
                  required
                  options={(designationsRes?.data ?? [])
                    .filter((d) => !d.deleted_at)
                    .map((d) => ({ label: d.title, value: d.id }))}
                  value={field.value}
                  onChange={(v) => field.onChange(String(v))}
                  placeholder={departmentId ? 'Select designation' : 'Select a department first'}
                  disabled={!departmentId}
                  error={errors.designationId?.message}
                />
              )}
            />
          </div>
          <div className={sectionStyles.formRow}>
            <Controller
              name="reportsTo"
              control={control}
              render={({ field }) => (
                <ManagerSelect
                  value={field.value}
                  onChange={field.onChange}
                  excludeIds={[employee.id]}
                />
              )}
            />
            <Controller
              name="joiningDate"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Date of joining"
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.joiningDate?.message}
                />
              )}
            />
          </div>
          <div className={sectionStyles.formRow}>
            <Controller
              name="employmentType"
              control={control}
              render={({ field }) => (
                <Select
                  label="Employment type"
                  options={EMPLOYMENT_TYPE_OPTIONS}
                  value={field.value ?? ''}
                  onChange={(v) => field.onChange(String(v))}
                  placeholder="Select type"
                />
              )}
            />
            <Controller
              name="workLocation"
              control={control}
              render={({ field }) => (
                <Select
                  label="Work location"
                  options={WORK_LOCATION_OPTIONS}
                  value={field.value ?? ''}
                  onChange={(v) => field.onChange(String(v))}
                  placeholder="Select location"
                />
              )}
            />
          </div>
          <Controller
            name="probationPeriod"
            control={control}
            render={({ field }) => (
              <Select
                label="Probation"
                options={PROBATION_OPTIONS}
                value={field.value ?? ''}
                onChange={(v) => field.onChange(String(v))}
                placeholder="Select probation"
              />
            )}
          />
          <div>
            <label className={sectionStyles.fieldLabel} htmlFor="job-notes">
              Note (optional)
            </label>
            <textarea id="job-notes" className={sectionStyles.textarea} {...register('notes')} />
            {errors.notes && <p className={sectionStyles.fieldError}>{errors.notes.message}</p>}
          </div>
          {defaults.reportsTo && !watch('reportsTo') && (
            <p className={sectionStyles.note}>
              Removing a manager isn't supported yet, so the current manager will stay.
            </p>
          )}
          <FormActions onCancel={() => setIsEditing(false)} isSaving={updateJob.isPending} />
        </form>
      ) : (
        <InfoRows
          rows={[
            { label: 'Department', value: employee.department?.name || profile?.department || '—' },
            {
              label: 'Designation',
              value: employee.designation?.title || profile?.designation || '—',
            },
            { label: 'Reporting manager', value: managerName },
            { label: 'Date of joining', value: formatDate(profile?.joiningDate) },
            {
              label: 'Employment type',
              value: labelOf(EMPLOYMENT_TYPE_OPTIONS, profile?.employmentType),
            },
            {
              label: 'Work location',
              value: labelOf(WORK_LOCATION_OPTIONS, profile?.workLocation ?? profile?.workModel),
            },
            { label: 'Probation', value: labelOf(PROBATION_OPTIONS, profile?.probationPeriod) },
            {
              label: 'Notice period',
              value: profile?.noticePeriod != null ? `${profile.noticePeriod} days` : '—',
            },
          ]}
        />
      )}
    </SectionCard>
  );
};
