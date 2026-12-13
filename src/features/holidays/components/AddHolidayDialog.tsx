import React, { useState } from 'react';
import { z } from 'zod';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { useAddHoliday } from '../hooks/useHolidays';
import { zodErrorsToFieldMap } from '../../../utils/validation';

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

export const AddHolidayDialog: React.FC<AddHolidayDialogProps> = ({
  open,
  onClose,
  calendarId,
  calendarYear,
}) => {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState<'PUBLIC' | 'OPTIONAL' | 'COMPANY'>('PUBLIC');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const holidaySchema = z.object({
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
  });

  const addHolidayMutation = useAddHoliday(calendarId, {
    onSuccess: () => {
      onClose();
      // Reset form
      setName('');
      setDate('');
      setType('PUBLIC');
      setColor(CATEGORY_COLORS[0]);
      setDescription('');
      setErrors({});
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = holidaySchema.safeParse({ name, date, type });
    if (!parsed.success) {
      setErrors(zodErrorsToFieldMap(parsed.error));
      return;
    }
    setErrors({});
    addHolidayMutation.mutate({
      name: parsed.data.name,
      date: parsed.data.date,
      type: parsed.data.type,
      color,
      description: description.trim(),
    });
  };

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
            onClick={handleSubmit}
            isLoading={addHolidayMutation.isPending}
            disabled={addHolidayMutation.isPending || !name.trim() || !date}
          >
            Save Holiday
          </Button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Input
          label="Holiday Name"
          placeholder="e.g. Christmas Day"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          error={errors.name}
          required
        />
        <DatePicker
          label="Select Date"
          value={date}
          onChange={(v) => {
            setDate(v);
            if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
          }}
          error={errors.date}
          required
          inline
        />
        <Select
          label="Holiday Type"
          options={[
            { value: 'PUBLIC', label: 'Public Holiday' },
            { value: 'OPTIONAL', label: 'Optional Holiday' },
            { value: 'COMPANY', label: 'Company Holiday' },
          ]}
          value={type}
          onChange={(e) => setType(e.target.value as 'PUBLIC' | 'OPTIONAL' | 'COMPANY')}
          required
        />
        <div className={styles.categorySection}>
          <label className={styles.label}>Category Colour</label>
          <div className={styles.colorPresets}>
            {CATEGORY_COLORS.map((c) => (
              <div
                key={c}
                className={`${styles.colorDot} ${color === c ? styles.selected : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
      </form>
    </Dialog>
  );
};
