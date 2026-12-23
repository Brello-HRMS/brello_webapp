import React, { useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { useAddHoliday, useUpdateHoliday } from '../hooks/useHolidays';
import { HOLIDAY_TYPE_COLORS, HOLIDAY_TYPE_OPTIONS } from '../constants/holidayTypes';

import styles from './AddHolidayDialog.module.scss';

import type { Holiday, HolidayType } from '../types';

interface AddHolidayDialogProps {
  open: boolean;
  onClose: () => void;
  calendarId: string;
  calendarYear?: number;
  /** When given, the dialog edits this holiday instead of adding a new one */
  editingHoliday?: Holiday | null;
  /** Pre-fills the date (YYYY-MM-DD) when adding, e.g. from a calendar day click */
  initialDate?: string;
}

interface AddHolidayFormData {
  name: string;
  date: string;
  type: HolidayType;
  description: string;
}

/**
 * Add or edit a holiday. Render it with a `key` that changes per holiday / date
 * so the form starts from the right values each time it opens.
 */
export const AddHolidayDialog: React.FC<AddHolidayDialogProps> = ({
  open,
  onClose,
  calendarId,
  calendarYear,
  editingHoliday = null,
  initialDate = '',
}) => {
  const isEditing = !!editingHoliday;

  const holidaySchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, 'Holiday name is required').max(100, 'Too long'),
        date: z
          .string()
          .trim()
          .min(1, 'Date is required')
          .refine(
            (d) => !calendarYear || d.startsWith(String(calendarYear)),
            `Date must fall within ${calendarYear}`,
          ),
        type: z.enum(['PUBLIC', 'OPTIONAL', 'COMPANY']),
        description: z.string(),
      }),
    [calendarYear],
  );

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<AddHolidayFormData>({
    resolver: zodResolver(holidaySchema),
    defaultValues: {
      name: editingHoliday?.name ?? '',
      date: editingHoliday ? editingHoliday.date.slice(0, 10) : initialDate,
      type: editingHoliday?.type ?? 'PUBLIC',
      description: editingHoliday?.description ?? '',
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const nameValue = watch('name');
  const dateValue = watch('date');

  const addHolidayMutation = useAddHoliday(calendarId, { onSuccess: () => onClose() });
  const updateHolidayMutation = useUpdateHoliday(calendarId, { onSuccess: () => onClose() });
  const isPending = addHolidayMutation.isPending || updateHolidayMutation.isPending;

  const onSubmit = handleSubmit((data) => {
    const payload = {
      name: data.name.trim(),
      date: data.date,
      type: data.type,
      color: HOLIDAY_TYPE_COLORS[data.type],
      description: data.description.trim(),
    };
    if (editingHoliday) {
      updateHolidayMutation.mutate({ id: editingHoliday.id, data: payload });
      return;
    }
    addHolidayMutation.mutate(payload);
  });

  return (
    <Dialog
      title={isEditing ? 'Edit holiday' : 'Add holiday'}
      open={open}
      onClose={onClose}
      maxWidth="450px"
      position="right"
      actions={
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={onSubmit}
            isLoading={isPending}
            disabled={isPending || !nameValue.trim() || !dateValue}
          >
            {isEditing ? 'Save changes' : 'Save holiday'}
          </Button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Input
          label="Holiday name"
          placeholder="e.g. Christmas Day"
          {...register('name')}
          error={errors.name?.message}
          required
        />
        <Controller
          name="date"
          control={control}
          render={({ field }) => (
            <DatePicker
              label="Date"
              value={field.value}
              onChange={field.onChange}
              error={errors.date?.message}
              required
              inline
            />
          )}
        />
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <Select
              label="Type"
              options={HOLIDAY_TYPE_OPTIONS}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value as HolidayType)}
              required
            />
          )}
        />
        <Input
          label="Description"
          placeholder="Optional"
          {...register('description')}
          error={errors.description?.message}
        />
      </form>
    </Dialog>
  );
};
