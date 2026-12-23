import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Select } from '../../../../../components/common';
import { Input } from '../../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../../components/ui/DatePicker/DatePicker';
import { useEmployeeMutations } from '../../../hooks/useEmployeeMutations';
import { FormActions, InfoRows, SectionCard } from '../../ProfileSections/SectionCard';
import { personalInfoSchema, type PersonalInfoValues } from '../../../validation/employeeSchemas';
import { getLocalTodayIso } from '../../../../../utils/validation';
import sectionStyles from '../../ProfileSections/ProfileSections.module.scss';

import type { EmployeeDetail } from '../../../types/employeeType';

export type PersonalDetailsPayload = Partial<
  Record<
    | 'phone'
    | 'dob'
    | 'gender'
    | 'maritalStatus'
    | 'bloodGroup'
    | 'presentAddress'
    | 'permanentAddress',
    string
  >
>;

interface PersonalInfoCardProps {
  employee: EmployeeDetail;
  canEdit?: boolean;
  /** Save through a different endpoint (e.g. "my profile"); defaults to the admin endpoint */
  onSave?: (data: PersonalDetailsPayload) => Promise<unknown>;
}

const GENDER_OPTIONS = [
  { label: 'Male', value: 'MALE' },
  { label: 'Female', value: 'FEMALE' },
  { label: 'Other', value: 'OTHER' },
];
const MARITAL_OPTIONS = [
  { label: 'Single', value: 'SINGLE' },
  { label: 'Married', value: 'MARRIED' },
  { label: 'Divorced', value: 'DIVORCED' },
  { label: 'Widowed', value: 'WIDOWED' },
];
const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({
  label: b,
  value: b,
}));

const labelFor = (options: Array<{ label: string; value: string }>, value?: string | null) =>
  (value && options.find((o) => o.value === value)?.label) || value || '—';

const formatDob = (dob: string | null | undefined): string => {
  if (!dob) return '—';
  const d = new Date(dob);
  return Number.isNaN(d.getTime())
    ? dob
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
};

/** Contact and personal details, editable in place. Email is the sign-in and can't change. */
export const PersonalInfoCard: React.FC<PersonalInfoCardProps> = ({
  employee,
  canEdit = false,
  onSave,
}) => {
  const { email, phone, profile } = employee;
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const { updatePersonal } = useEmployeeMutations(employee.id);

  const presentAddress = profile?.presentAddress ?? profile?.address ?? '';
  const defaults: PersonalInfoValues = {
    phone: phone ?? '',
    dob: profile?.dob?.slice(0, 10) ?? '',
    gender: profile?.gender ?? '',
    maritalStatus: profile?.maritalStatus ?? '',
    bloodGroup: profile?.bloodGroup ?? '',
    presentAddress,
    permanentAddress: profile?.permanentAddress ?? '',
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PersonalInfoValues>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: defaults,
  });

  const onSubmit = async (v: PersonalInfoValues) => {
    if (v.dob && v.dob > getLocalTodayIso()) return;
    // The API ignores empty values, so only send what's filled in
    const payload: PersonalDetailsPayload = {};
    (Object.keys(v) as Array<keyof PersonalInfoValues>).forEach((key) => {
      if (v[key]) payload[key] = v[key];
    });

    if (onSave) {
      setIsSavingCustom(true);
      try {
        await onSave(payload);
        setIsEditing(false);
      } catch {
        // the caller reports the error; keep the form open
      } finally {
        setIsSavingCustom(false);
      }
      return;
    }
    updatePersonal.mutate(payload, { onSuccess: () => setIsEditing(false) });
  };

  const selectField = (
    name: 'gender' | 'maritalStatus' | 'bloodGroup',
    label: string,
    options: Array<{ label: string; value: string }>,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Select
          label={label}
          options={options}
          value={field.value}
          onChange={(val) => field.onChange(String(val))}
          placeholder="Select"
        />
      )}
    />
  );

  return (
    <SectionCard
      title="Personal info"
      onEdit={
        canEdit && !isEditing
          ? () => {
              reset(defaults);
              setIsEditing(true);
            }
          : undefined
      }
    >
      {isEditing ? (
        <form className={sectionStyles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
          <Input id="personal-email" label="Email" value={email} disabled readOnly />
          <div className={sectionStyles.formRow}>
            <Input
              label="Phone"
              placeholder="+91 98765 43210"
              id="personal-phone"
              {...register('phone')}
              error={errors.phone?.message}
            />
            <Controller
              name="dob"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Date of birth"
                  value={field.value}
                  onChange={field.onChange}
                  error={
                    field.value && field.value > getLocalTodayIso()
                      ? "Date of birth can't be in the future"
                      : errors.dob?.message
                  }
                />
              )}
            />
          </div>
          <div className={sectionStyles.formRow}>
            {selectField('gender', 'Gender', GENDER_OPTIONS)}
            {selectField('maritalStatus', 'Marital status', MARITAL_OPTIONS)}
          </div>
          {selectField('bloodGroup', 'Blood group', BLOOD_GROUP_OPTIONS)}
          <Input
            label="Current address"
            placeholder="Street, city, state, PIN"
            id="personal-presentAddress"
            {...register('presentAddress')}
            error={errors.presentAddress?.message}
          />
          <Input
            label="Permanent address"
            placeholder="Street, city, state, PIN"
            id="personal-permanentAddress"
            {...register('permanentAddress')}
            error={errors.permanentAddress?.message}
          />
          <FormActions
            onCancel={() => setIsEditing(false)}
            isSaving={onSave ? isSavingCustom : updatePersonal.isPending}
          />
        </form>
      ) : (
        <InfoRows
          rows={[
            { label: 'Email', value: email || '—' },
            { label: 'Phone', value: phone || '—' },
            { label: 'Date of birth', value: formatDob(profile?.dob) },
            { label: 'Gender', value: labelFor(GENDER_OPTIONS, profile?.gender) },
            { label: 'Marital status', value: labelFor(MARITAL_OPTIONS, profile?.maritalStatus) },
            { label: 'Blood group', value: profile?.bloodGroup || '—' },
            { label: 'Current address', value: presentAddress || '—' },
            { label: 'Permanent address', value: profile?.permanentAddress || '—' },
          ]}
        />
      )}
    </SectionCard>
  );
};
