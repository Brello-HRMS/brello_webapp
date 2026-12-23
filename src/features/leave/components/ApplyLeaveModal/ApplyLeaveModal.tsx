import React, { useEffect, useState } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import moment from 'moment';

import { Dialog, Button, Checkbox } from '../../../../components/common';
import { Select } from '../../../../components/ui/Select/Select';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { leaveRequestApi } from '../../api/leaveRequestApi';
import { useCreateLeaveRequest } from '../../hooks/useLeaveRequest';
import { useMyLeaveBalance } from '../../../../hooks/useLeaveBalances';

import styles from './ApplyLeaveModal.module.scss';

import type { BalanceView } from '../../../../api/leaveBalances';

const schema = z
  .object({
    leave_type_id: z.string({ error: 'Leave type is required' }).min(1, 'Leave type is required'),
    from_date: z.string({ error: 'Start date is required' }).min(1, 'Start date is required'),
    to_date: z.string({ error: 'End date is required' }).min(1, 'End date is required'),
    reason: z
      .string({ error: 'Reason is required' })
      .trim()
      .min(5, 'Reason must be at least 5 characters')
      .max(500, 'Reason cannot exceed 500 characters'),
    is_half_day: z.boolean().optional(),
    half_day_slot: z.enum(['FIRST_HALF', 'SECOND_HALF']).optional(),
  })
  .refine(
    (data) => {
      if (
        data.from_date &&
        data.to_date &&
        moment(data.to_date).isBefore(moment(data.from_date), 'day')
      ) {
        return false;
      }
      return true;
    },
    {
      message: 'End date must be on or after start date',
      path: ['to_date'],
    },
  )
  .refine(
    (data) => {
      if (data.is_half_day && data.from_date && data.to_date && data.from_date !== data.to_date) {
        return false;
      }
      return true;
    },
    {
      message: 'Half-day leave must be on a single date',
      path: ['to_date'],
    },
  )
  .refine(
    (data) => {
      if (data.is_half_day && !data.half_day_slot) {
        return false;
      }
      return true;
    },
    {
      message: 'Half day slot is required',
      path: ['half_day_slot'],
    },
  );

type ApplyLeaveFormValues = z.infer<typeof schema>;

interface ApplyLeaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pre-selects this leave type, e.g. when opened from a balance card */
  defaultLeaveTypeId?: string;
}

export const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({
  isOpen,
  onClose,
  defaultLeaveTypeId,
}) => {
  const { mutateAsync: createLeaveRequest, isPending } = useCreateLeaveRequest();
  const [validationResult, setValidationResult] = useState<{
    key: string;
    days: number | null;
    notes: string[];
    hasErrors: boolean;
  } | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ApplyLeaveFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      leave_type_id: '',
      from_date: '',
      to_date: '',
      reason: '',
      is_half_day: false,
    },
  });

  const leaveTypeId = useWatch({ control, name: 'leave_type_id' });
  const fromDate = useWatch({ control, name: 'from_date' });
  const toDate = useWatch({ control, name: 'to_date' });
  const isHalfDay = useWatch({ control, name: 'is_half_day' });
  const halfDaySlot = useWatch({ control, name: 'half_day_slot' });
  const { data: balanceData } = useMyLeaveBalance();

  const leaveTypes = React.useMemo(() => {
    const balances = balanceData?.balances || [];
    return balances.map((b: BalanceView) => ({
      value: b.leave_type_id,
      label: b.is_unlimited
        ? `${b.leave_type_name} (Unlimited)`
        : `${b.leave_type_name} (${b.available_days} available)`,
    }));
  }, [balanceData]);

  const validationKey = isOpen
    ? `${leaveTypeId}|${fromDate}|${toDate}|${isHalfDay}|${halfDaySlot ?? ''}`
    : '';
  const canValidate = Boolean(
    isOpen && leaveTypeId && fromDate && toDate && (!isHalfDay || halfDaySlot),
  );

  useEffect(() => {
    if (!isOpen) {
      reset();
    } else if (defaultLeaveTypeId) {
      setValue('leave_type_id', defaultLeaveTypeId);
    }
  }, [isOpen, reset, setValue, defaultLeaveTypeId]);

  // Half day is a per-type setting; hide the option for types that don't allow it
  const selectedBalance = balanceData?.balances?.find((b) => b.leave_type_id === leaveTypeId);
  const allowHalfDay = selectedBalance?.allow_half_day !== false;

  useEffect(() => {
    if (!allowHalfDay && isHalfDay) {
      setValue('is_half_day', false);
      setValue('half_day_slot', undefined);
    }
  }, [allowHalfDay, isHalfDay, setValue]);

  useEffect(() => {
    if (isHalfDay && fromDate && toDate !== fromDate) {
      setValue('to_date', fromDate, { shouldValidate: true });
    }
  }, [isHalfDay, fromDate, toDate, setValue]);

  useEffect(() => {
    if (!canValidate) return;
    let cancelled = false;

    leaveRequestApi
      .validate({
        leave_type_id: leaveTypeId,
        from_date: fromDate,
        to_date: toDate,
        is_half_day: isHalfDay,
        half_day_slot: isHalfDay ? halfDaySlot : undefined,
      })
      .then((res) => {
        if (cancelled) return;
        const payload = res.data?.data;
        const days =
          payload?.computed_days_breakdown?.billable_days !== undefined
            ? payload.computed_days_breakdown.billable_days
            : null;
        const notes: string[] = [...(payload?.warnings ?? [])];
        const serverErrors = payload?.errors ?? [];
        for (const err of serverErrors) {
          notes.push(
            typeof err === 'string' ? err : err.message || err.code || 'Invalid leave range',
          );
        }
        setValidationResult({
          key: validationKey,
          days,
          notes,
          hasErrors: serverErrors.length > 0,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setValidationResult(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canValidate, validationKey, leaveTypeId, fromDate, toDate, isHalfDay, halfDaySlot]);

  const activeValidation =
    canValidate && validationResult?.key === validationKey ? validationResult : null;
  const validatedDays = activeValidation?.days ?? null;
  const validationNotes = activeValidation?.notes ?? [];
  const hasValidationError = Boolean(activeValidation?.hasErrors);

  const submitRequest = async (data: ApplyLeaveFormValues) => {
    if (hasValidationError) return;
    try {
      await createLeaveRequest({
        ...data,
        half_day_slot: data.is_half_day ? data.half_day_slot : undefined,
        submit: true,
      });
      onClose();
    } catch {
      // Error is handled by mutation
    }
  };

  const fallbackDays = React.useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const start = moment(fromDate).startOf('day');
    const end = moment(toDate).startOf('day');
    if (end.isBefore(start)) return 0;

    let days = end.diff(start, 'days') + 1;
    if (isHalfDay) days -= 0.5;
    return Math.max(0, days);
  }, [fromDate, toDate, isHalfDay]);

  const computedDays = validatedDays ?? fallbackDays;

  const dialogActions = (
    <>
      <Button
        variant="secondary"
        onClick={onClose}
        type="button"
        disabled={isPending}
        style={{ flex: 1 }}
      >
        Cancel
      </Button>
      <Button
        variant="primary"
        type="submit"
        form="apply-leave-form"
        isLoading={isPending}
        disabled={hasValidationError}
        style={{ flex: 1 }}
      >
        Apply
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title="Apply for leave"
      position="right"
      actions={dialogActions}
    >
      <form id="apply-leave-form" onSubmit={handleSubmit(submitRequest)} className={styles.form}>
        <Controller
          name="leave_type_id"
          control={control}
          render={({ field }) => (
            <Select
              label="Leave type"
              options={leaveTypes}
              value={field.value}
              onChange={field.onChange}
              error={errors.leave_type_id?.message}
            />
          )}
        />

        <div className={styles.row}>
          <Controller
            name="from_date"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="From"
                value={field.value}
                onChange={field.onChange}
                error={errors.from_date?.message}
              />
            )}
          />
          <Controller
            name="to_date"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="To"
                value={field.value}
                onChange={field.onChange}
                error={errors.to_date?.message}
              />
            )}
          />
        </div>

        <div className={styles.daysBadge}>Days: {computedDays}</div>
        {validationNotes.length > 0 && (
          <div className={styles.validationNotes}>{validationNotes.join(' · ')}</div>
        )}

        {allowHalfDay && (
          <div className={styles.checkboxGroup}>
            <Controller
              name="is_half_day"
              control={control}
              render={({ field }) => (
                <Checkbox label="Half day" checked={field.value} onChange={field.onChange} />
              )}
            />
          </div>
        )}

        {allowHalfDay && isHalfDay && (
          <Controller
            name="half_day_slot"
            control={control}
            render={({ field }) => (
              <Select
                label="Session"
                options={[
                  { value: 'FIRST_HALF', label: 'First half (morning)' },
                  { value: 'SECOND_HALF', label: 'Second half (afternoon)' },
                ]}
                value={field.value}
                onChange={field.onChange}
                error={errors.half_day_slot?.message}
              />
            )}
          />
        )}

        <Controller
          name="reason"
          control={control}
          render={({ field }) => (
            <TextArea
              label="Reason"
              value={field.value || ''}
              onChange={field.onChange}
              error={errors.reason?.message}
              rows={4}
            />
          )}
        />
      </form>
    </Dialog>
  );
};
