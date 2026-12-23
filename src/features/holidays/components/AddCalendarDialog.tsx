import React, { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { ToggleButton } from '../../../components/common/ToggleButton/ToggleButton';
import { useCalendars, useCreateCalendar, useUpdateCalendar } from '../hooks/useHolidays';
import { defaultCalendarName } from '../constants/holidayTypes';

import styles from './AddCalendarDialog.module.scss';

import type { Calendar } from '../types';

const calendarSchema = z.object({
  name: z.string().trim().min(1, 'Calendar name is required').max(100, 'Too long'),
  year: z.string().refine((val) => {
    const num = Number(val);
    return Number.isInteger(num) && num >= 2000 && num <= 2100;
  }, 'Year must be between 2000 and 2100'),
});

type CalendarFormData = z.infer<typeof calendarSchema>;

interface AddCalendarDialogProps {
  open: boolean;
  onClose: () => void;
  editingCalendar?: Calendar | null;
}

/** Picks the calendar to copy from: the active one for that year, else any for that year. */
const findSourceCalendar = (calendars: Calendar[], year: number) => {
  const sameYear = calendars.filter((c) => c.year === year);
  return sameYear.find((c) => c.status === 'ACTIVE' || c.is_active) ?? sameYear[0];
};

export const AddCalendarDialog: React.FC<AddCalendarDialogProps> = ({
  open,
  onClose,
  editingCalendar = null,
}) => {
  const currentYear = new Date().getFullYear();
  const [copyPrevious, setCopyPrevious] = useState(true);
  const { data: calendarsResponse } = useCalendars(undefined, { enabled: open });
  const calendars = useMemo(() => calendarsResponse?.data ?? [], [calendarsResponse]);

  const {
    register,
    control,
    watch,
    reset,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<CalendarFormData>({
    resolver: zodResolver(calendarSchema),
    defaultValues: {
      name: editingCalendar?.name ?? defaultCalendarName(currentYear),
      year: editingCalendar ? String(editingCalendar.year) : String(currentYear),
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const nameValue = watch('name');
  const yearValue = watch('year');
  const parsedYearValue = parseInt(yearValue, 10);

  const isEditing = !!editingCalendar;
  const sourceCalendar = isEditing ? undefined : findSourceCalendar(calendars, parsedYearValue - 1);

  const createCalendarMutation = useCreateCalendar({
    onSuccess: () => {
      onClose();
      reset({ name: defaultCalendarName(currentYear), year: String(currentYear) });
    },
  });

  const updateCalendarMutation = useUpdateCalendar({
    onSuccess: () => {
      onClose();
    },
  });

  const isPending = createCalendarMutation.isPending || updateCalendarMutation.isPending;

  const handleYearChange = (newYear: string, onChange: (value: string) => void) => {
    // Keep the suggested name in step with the year unless the admin typed their own
    const currentName = getValues('name').trim();
    if (!isEditing && (!currentName || currentName === defaultCalendarName(getValues('year')))) {
      setValue('name', defaultCalendarName(newYear));
    }
    onChange(newYear);
  };

  const onSubmit = handleSubmit((data) => {
    const parsedYear = parseInt(data.year, 10);
    if (editingCalendar) {
      updateCalendarMutation.mutate({
        id: editingCalendar.id,
        data: { name: data.name, year: parsedYear },
      });
      return;
    }
    const source = findSourceCalendar(calendars, parsedYear - 1);
    createCalendarMutation.mutate({
      name: data.name,
      year: parsedYear,
      ...(copyPrevious && source ? { clone_from_calendar_id: source.id } : {}),
    });
  });

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    for (let i = -1; i < 10; i += 1) years.add(currentYear + i);
    if (editingCalendar) years.add(editingCalendar.year);
    return Array.from(years)
      .sort((a, b) => a - b)
      .map((y) => ({ value: y.toString(), label: y.toString() }));
  }, [currentYear, editingCalendar]);

  return (
    <Dialog
      title={isEditing ? 'Edit calendar' : 'Add calendar'}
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
            disabled={isPending || !nameValue.trim()}
          >
            {isEditing ? 'Save changes' : 'Create calendar'}
          </Button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Controller
          name="year"
          control={control}
          render={({ field }) => (
            <Select
              label="Year"
              options={yearOptions}
              value={field.value}
              onChange={(e) => handleYearChange(e.target.value, field.onChange)}
              error={errors.year?.message}
              required
            />
          )}
        />
        <Input
          label="Calendar name"
          placeholder={defaultCalendarName(yearValue)}
          {...register('name')}
          error={errors.name?.message}
          required
        />
        {!isEditing && sourceCalendar && (
          <div className={styles.toggleRow}>
            <div className={styles.toggleInfo}>
              <span className={styles.toggleLabel}>Copy holidays from {parsedYearValue - 1}</span>
              <span className={styles.toggleDescription}>
                Starts with the {sourceCalendar.holiday_count || 0} holidays in “
                {sourceCalendar.name}”. You can change the dates afterwards.
              </span>
            </div>
            <ToggleButton checked={copyPrevious} onChange={setCopyPrevious} />
          </div>
        )}
        {!isEditing && (
          <p className={styles.hint}>
            New calendars start inactive. Set one as active when it&apos;s ready — employees are
            notified then.
          </p>
        )}
      </form>
    </Dialog>
  );
};
