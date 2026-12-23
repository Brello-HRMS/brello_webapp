import React, { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';

import { Button, Checkbox, Dialog, Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { useDepartments } from '../../../department/hooks/useDepartments';
import { useDesignations } from '../../../designation/hooks/useDesignations';
import { Status } from '../../../../types/common';
import { createEmployee, finalizeOnboarding } from '../../api/employee';
import { showToast } from '../../../ToastFeature/ShowToast';
import { ManagerSelect } from '../ManagerSelect/ManagerSelect';
import { quickAddSchema, type QuickAddValues } from '../../validation/employeeSchemas';
import { apiErrorMessage } from '../../utils/apiErrorMessage';
import { WorkLocation } from '../../types/employeeType';

import styles from './QuickAddEmployee.module.scss';

/** Leftover from the old multi-step wizard, which silently resumed abandoned drafts. */
const LEGACY_WIZARD_STORAGE_KEY = 'brello_onboarding_wizard_state';

export interface QuickAddPrefill {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  departmentId?: string;
  designationId?: string;
  reportsTo?: string;
  joiningDate?: string;
  /** Older callers send both dates; joiningDate wins */
  employmentDate?: string;
  workLocation?: string;
}

export interface QuickAddEmployeeProps {
  open: boolean;
  onClose: () => void;
  /** Starting values, e.g. from an accepted offer */
  prefill?: QuickAddPrefill;
  /** Prefilled fields shown read-only, e.g. a name that must match the offer */
  lockedFields?: string[];
  /** Fired once the employee exists (before the invite), with the new id */
  onCreated?: (employeeId: string) => void;
}

const isWorkLocation = (v?: string): v is WorkLocation =>
  !!v && (Object.values(WorkLocation) as string[]).includes(v);

/**
 * One screen to add an employee: name, email, department, designation,
 * manager and joining date. Everything else (payroll, documents, education,
 * experience, assets, role) is completed later on the employee's profile.
 */
export const QuickAddEmployee: React.FC<QuickAddEmployeeProps> = ({
  open,
  onClose,
  prefill,
  lockedFields = [],
  onCreated,
}) => {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const isLocked = (field: keyof QuickAddPrefill) => lockedFields.includes(field);

  useEffect(() => {
    localStorage.removeItem(LEGACY_WIZARD_STORAGE_KEY);
  }, []);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<QuickAddValues>({
    resolver: zodResolver(quickAddSchema),
    defaultValues: {
      firstName: prefill?.firstName ?? '',
      lastName: prefill?.lastName ?? '',
      email: prefill?.email ?? '',
      departmentId: prefill?.departmentId ?? '',
      designationId: prefill?.designationId ?? '',
      reportsTo: prefill?.reportsTo ?? '',
      joiningDate: (prefill?.joiningDate || prefill?.employmentDate || '').slice(0, 10),
      sendInvite: true,
    },
  });

  const departmentId = watch('departmentId');
  const sendInvite = watch('sendInvite');

  const { data: departmentsRes } = useDepartments(
    { status: Status.ACTIVE, limit: 200 },
    { enabled: open },
  );
  const { data: designationsRes, isLoading: isLoadingDesignations } = useDesignations(
    { status: Status.ACTIVE, department_id: departmentId || undefined },
    { enabled: open && !!departmentId },
  );

  const departmentOptions = (departmentsRes?.data?.data ?? []).map((d) => ({
    label: d.name,
    value: d.id,
  }));
  const designationOptions = useMemo(
    () =>
      (designationsRes?.data ?? [])
        // The filter is applied by the API; this guards older responses that ignore it
        .filter((d) => !d.deleted_at && (!d.department_id || d.department_id === departmentId))
        .map((d) => ({ label: d.title, value: d.id })),
    [designationsRes, departmentId],
  );

  const onSubmit = async (values: QuickAddValues) => {
    setIsSaving(true);
    let newId: string | undefined;
    try {
      const res = (await createEmployee({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: prefill?.phone || undefined,
        departmentId: values.departmentId,
        designationId: values.designationId,
        reportsTo: values.reportsTo || undefined,
        profile: {
          joiningDate: values.joiningDate,
          workLocation: isWorkLocation(prefill?.workLocation) ? prefill?.workLocation : undefined,
        },
      })) as { data?: { id?: string } };
      newId = res?.data?.id;
      if (!newId) throw new Error('The server did not return the new employee');
      onCreated?.(newId);
    } catch (err) {
      showToast(apiErrorMessage(err, "Couldn't add the employee"), 'error');
      setIsSaving(false);
      return;
    }

    const name = `${values.firstName} ${values.lastName}`.trim();
    if (values.sendInvite) {
      try {
        await finalizeOnboarding(newId);
        showToast(`${name} added. Invite sent to ${values.email}.`, 'success');
      } catch (err) {
        showToast(
          `${name} was added, but the invite didn't send (${apiErrorMessage(err, 'unknown error')}). Send it from their profile.`,
          'warning',
        );
      }
    } else {
      showToast(`${name} added. Send the invite from their profile when ready.`, 'success');
    }

    void queryClient.invalidateQueries({ queryKey: ['employees'] });
    void queryClient.invalidateQueries({ queryKey: ['employee-dropdown'] });
    void queryClient.invalidateQueries({ queryKey: ['hierarchy'] });
    setIsSaving(false);
    onClose();
  };

  const actions = (
    <div className={styles.actions}>
      <Button variant="secondary" type="button" onClick={onClose} disabled={isSaving}>
        Cancel
      </Button>
      <Button
        variant="primary"
        type="submit"
        form="quick-add-employee"
        isLoading={isSaving}
        disabled={isSaving}
      >
        {sendInvite ? 'Add and send invite' : 'Add employee'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title="Add employee"
      description="Payroll, documents and other details can be added from their profile later."
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="34rem"
      position="right"
    >
      <form
        id="quick-add-employee"
        className={styles.form}
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <div className={styles.row}>
          <Input
            label="First name"
            required
            autoFocus={!isLocked('firstName')}
            {...register('firstName')}
            error={errors.firstName?.message}
            disabled={isLocked('firstName')}
          />
          <Input
            label="Last name"
            required
            {...register('lastName')}
            error={errors.lastName?.message}
            disabled={isLocked('lastName')}
          />
        </div>

        <div>
          <Input
            label="Work email"
            type="email"
            required
            placeholder="name@company.com"
            autoFocus={isLocked('firstName')}
            {...register('email')}
            error={errors.email?.message}
            disabled={isLocked('email')}
          />
          <p className={styles.hint}>
            {isLocked('firstName')
              ? "Use their company email, not the personal email they applied with. They'll sign in with it."
              : "They'll sign in with this email."}
          </p>
        </div>

        <Controller
          name="departmentId"
          control={control}
          render={({ field }) => (
            <Select
              label="Department"
              required
              placeholder="Select department"
              options={departmentOptions}
              value={field.value}
              onChange={(v) => {
                field.onChange(String(v));
                // A designation from another department no longer fits
                setValue('designationId', '');
              }}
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
              placeholder={
                !departmentId
                  ? 'Select a department first'
                  : isLoadingDesignations
                    ? 'Loading…'
                    : designationOptions.length === 0
                      ? 'No designations in this department'
                      : 'Select designation'
              }
              options={designationOptions}
              value={field.value}
              onChange={(v) => field.onChange(String(v))}
              disabled={!departmentId}
              error={errors.designationId?.message}
            />
          )}
        />

        <Controller
          name="reportsTo"
          control={control}
          render={({ field }) => (
            <ManagerSelect
              value={field.value}
              onChange={field.onChange}
              error={errors.reportsTo?.message}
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

        <Controller
          name="sendInvite"
          control={control}
          render={({ field }) => (
            <Checkbox
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              label="Email them an invite to sign in now"
            />
          )}
        />
      </form>
    </Dialog>
  );
};
