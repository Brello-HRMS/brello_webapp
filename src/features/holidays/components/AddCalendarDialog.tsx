import React, { useState } from 'react';

import { Dialog } from '../../../components/common/Dialog/Dialog';
import { Button } from '../../../components/common/Button/Button';
import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { ToggleButton } from '../../../components/common/ToggleButton/ToggleButton';
import { useCreateCalendar, useUpdateCalendar } from '../hooks/useHolidays';

import styles from './AddCalendarDialog.module.scss';

import type { Calendar } from '../types';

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
  const [name, setName] = useState(editingCalendar?.name ?? '');
  const [year, setYear] = useState(
    editingCalendar ? String(editingCalendar.year) : new Date().getFullYear().toString(),
  );
  const [isActive, setIsActive] = useState(editingCalendar?.is_active ?? true);
  const [copyPrevious, setCopyPrevious] = useState(false);

  const createCalendarMutation = useCreateCalendar({
    onSuccess: () => {
      onClose();
      setName('');
    },
  });

  const updateCalendarMutation = useUpdateCalendar({
    onSuccess: () => {
      onClose();
    },
  });

  const isEditing = !!editingCalendar;
  const isPending = createCalendarMutation.isPending || updateCalendarMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCalendar) {
      updateCalendarMutation.mutate({
        id: editingCalendar.id,
        data: { name, year: parseInt(year, 10) },
      });
      return;
    }
    createCalendarMutation.mutate({
      name,
      year: parseInt(year, 10),
    });
  };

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
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit} isLoading={isPending} disabled={!name}>
            {isEditing ? 'Save changes' : 'Create calendar'}
          </Button>
        </div>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <Input
          label="Calendar Name"
          placeholder="e.g. India - 2026"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Select
          label="Year"
          options={yearOptions}
          value={year}
          onChange={(e) => setYear(e.target.value)}
          required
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
              Automatically copy holidays and regional savings from the {parseInt(year) - 1}{' '}
              calendar.
            </span>
          </div>
          <ToggleButton checked={copyPrevious} onChange={setCopyPrevious} />
        </div>
      </form>
    </Dialog>
  );
};
