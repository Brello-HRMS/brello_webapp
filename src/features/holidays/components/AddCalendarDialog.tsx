import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { ToggleButton } from '../../../components/common/ToggleButton/ToggleButton';
import { useCreateCalendar, useUpdateCalendar } from '../hooks/useHolidays';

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

export const AddCalendarDialog: React.FC<AddCalendarDialogProps> = ({
  open,
  onClose,
  editingCalendar = null,
}) => {
  const [isActive, setIsActive] = useState(editingCalendar?.is_active ?? true);
  const [copyPrevious, setCopyPrevious] = useState(false);

  const {
    register,
    control,
    watch,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<CalendarFormData>({
    resolver: zodResolver(calendarSchema),
    defaultValues: {
      name: editingCalendar?.name ?? '',
      year: editingCalendar ? String(editingCalendar.year) : new Date().getFullYear().toString(),
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const nameValue = watch('name');
  const yearValue = watch('year');

  const createCalendarMutation = useCreateCalendar({
    onSuccess: () => {
      onClose();
      reset({ name: '', year: new Date().getFullYear().toString() });
    },
  });

  const updateCalendarMutation = useUpdateCalendar({
    onSuccess: () => {
      onClose();
    },
  });

  const isEditing = !!editingCalendar;
  const isPending = createCalendarMutation.isPending || updateCalendarMutation.isPending;

  const onSubmit = handleSubmit((data) => {
    const parsedYear = parseInt(data.year, 10);
    if (editingCalendar) {
      updateCalendarMutation.mutate({
        id: editingCalendar.id,
        data: { name: data.name, year: parsedYear },
      });
      return;
    }
    createCalendarMutation.mutate({
      name: data.name,
      year: parsedYear,
    });
  });

  const yearOptions = Array.from({ length: 10 }, (_, i) => {
    const y = new Date().getFullYear() + i;
    return { value: y.toString(), label: y.toString() };
  });

  return (
    <Dialog
      title={isEditing ? 'Edit Calendar' : 'Add New Calendar'}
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
        <Input
          label="Calendar Name"
          placeholder="e.g. India - 2026"
          {...register('name')}
          error={errors.name?.message}
          required
        />
        <Controller
          name="year"
          control={control}
          render={({ field }) => (
            <Select
              label="Year"
              options={yearOptions}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value)}
              error={errors.year?.message}
              required
            />
          )}
        />
        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.toggleLabel}>Status</span>
            <span className={styles.toggleDescription}>Set the initial visibility state</span>
          </div>
          <div className={styles.statusBadge}>
            <span className={isActive ? styles.activeText : styles.inactiveText}>
              {isActive ? 'ACTIVE' : 'INACTIVE'}
            </span>
            <ToggleButton checked={isActive} onChange={setIsActive} />
          </div>
        </div>
        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.toggleLabel}>Clone from previous year</span>
            <span className={styles.toggleDescription}>
              Automatically copy holidays and regional savings from the {parseInt(yearValue) - 1}{' '}
              calendar.
            </span>
          </div>
          <ToggleButton checked={copyPrevious} onChange={setCopyPrevious} />
        </div>
      </form>
    </Dialog>
  );
};
