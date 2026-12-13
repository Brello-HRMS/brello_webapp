import React, { useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { useAddHoliday } from '../hooks/useHolidays';

import styles from './AddHolidayDialog.module.scss';

interface AddHolidayDialogProps {
  open: boolean;
  onClose: () => void;
  calendarId: string;
  calendarYear?: number;
}

const CATEGORY_COLORS = [
  '#FFC107', // Yellow
  '#4ADE80', // Green
  '#60A5FA', // Blue
  '#F87171', // Red
  '#A78BFA', // Purple
];

interface AddHolidayFormData {
  name: string;
  date: string;
  type: 'PUBLIC' | 'OPTIONAL' | 'COMPANY';
  color: string;
  description: string;
}

const DEFAULT_VALUES: AddHolidayFormData = {
  name: '',
  date: '',
  type: 'PUBLIC',
  color: CATEGORY_COLORS[0],
  description: '',
};

export const AddHolidayDialog: React.FC<AddHolidayDialogProps> = ({
  open,
  onClose,
  calendarId,
  calendarYear,
}) => {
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
            `Date must fall within the ${calendarYear} calendar year`,
          ),
        type: z.enum(['PUBLIC', 'OPTIONAL', 'COMPANY']),
        color: z.string(),
        description: z.string(),
      }),
    [calendarYear],
  );

  const {
    register,
    control,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<AddHolidayFormData>({
    resolver: zodResolver(holidaySchema),
    defaultValues: DEFAULT_VALUES,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const nameValue = watch('name');
  const dateValue = watch('date');
  const colorValue = watch('color');

  const addHolidayMutation = useAddHoliday(calendarId, {
    onSuccess: () => {
      onClose();
      reset(DEFAULT_VALUES);
    },
  });

  const onSubmit = handleSubmit((data) => {
    addHolidayMutation.mutate({
      name: data.name,
      date: data.date,
      type: data.type,
      color: data.color,
      description: data.description.trim(),
    });
  });

  return (
    <Dialog
      title="Add Holiday"
      open={open}
      onClose={onClose}
      maxWidth="450px"
      position="right"
      actions={
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose} disabled={addHolidayMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={onSubmit}
            isLoading={addHolidayMutation.isPending}
            disabled={addHolidayMutation.isPending || !nameValue.trim() || !dateValue}
          >
            Save Holiday
          </Button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Input
          label="Holiday Name"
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
              label="Select Date"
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
              label="Holiday Type"
              options={[
                { value: 'PUBLIC', label: 'Public Holiday' },
                { value: 'OPTIONAL', label: 'Optional Holiday' },
                { value: 'COMPANY', label: 'Company Holiday' },
              ]}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value as 'PUBLIC' | 'OPTIONAL' | 'COMPANY')}
              required
            />
          )}
        />
        <div className={styles.categorySection}>
          <label className={styles.label}>Category Colour</label>
          <div className={styles.colorPresets}>
            {CATEGORY_COLORS.map((c) => (
              <div
                key={c}
                className={`${styles.colorDot} ${colorValue === c ? styles.selected : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => setValue('color', c)}
              />
            ))}
          </div>
        </div>
      </form>
    </Dialog>
  );
};
