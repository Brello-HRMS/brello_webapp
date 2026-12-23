import { WEEKDAY_PICKER_ORDER, WEEKDAY_SHORT, describeRecurrence } from '../../utils/recurrence';
import { formatShortDate } from '../../utils/workFormat';
import { cx } from '../../utils/cx';

import styles from './TaskDrawer.module.scss';

import type { WorkRecurrenceInput } from '../../api/workApi';
import type { WorkRecurrenceFrequency, WorkTask } from '../../types/workTypes';

interface TaskRecurrenceProps {
  task: WorkTask;
  canEdit: boolean;
  onChange: (recurrence: WorkRecurrenceInput | null) => void;
}

const FREQUENCY_OPTIONS: { value: WorkRecurrenceFrequency | 'NONE'; label: string }[] = [
  { value: 'NONE', label: 'Does not repeat' },
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
];

/**
 * Repeat settings for a top-level task. Each change saves straight away; the
 * nightly job creates the next copy on its occurrence date.
 */
export const TaskRecurrence = ({ task, canEdit, onChange }: TaskRecurrenceProps) => {
  const rule = task.recurrence ?? null;

  const current: WorkRecurrenceInput | null = rule
    ? {
        frequency: rule.frequency,
        interval: rule.interval,
        weekdays: rule.weekdays,
        end_date: rule.end_date ?? null,
      }
    : null;

  const save = (patch: Partial<WorkRecurrenceInput>) => {
    if (!current) return;
    onChange({ ...current, ...patch });
  };

  const toggleWeekday = (day: number) => {
    const days = new Set(current?.weekdays ?? []);
    if (days.has(day)) {
      if (days.size === 1) return; // keep at least one day
      days.delete(day);
    } else {
      days.add(day);
    }
    save({ weekdays: [...days].sort((a, b) => a - b) });
  };

  return (
    <div className={styles.recurrence}>
      <select
        className={styles.inlineInput}
        value={rule?.frequency ?? 'NONE'}
        disabled={!canEdit}
        aria-label="Repeat"
        onChange={(e) => {
          const value = e.target.value as WorkRecurrenceFrequency | 'NONE';
          onChange(value === 'NONE' ? null : { frequency: value, interval: 1 });
        }}
      >
        {FREQUENCY_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {rule && current && (
        <>
          <label className={styles.recurrenceLine}>
            Every
            <input
              type="number"
              min={1}
              max={365}
              className={cx(styles.inlineInput, styles.recurrenceInterval)}
              defaultValue={rule.interval}
              key={`${task.id}-${rule.interval}`}
              disabled={!canEdit}
              aria-label="Repeat interval"
              onBlur={(e) => {
                const n = Math.min(365, Math.max(1, Math.floor(Number(e.target.value) || 1)));
                if (n !== rule.interval) save({ interval: n });
              }}
            />
            {rule.frequency === 'DAILY'
              ? 'day(s)'
              : rule.frequency === 'WEEKLY'
                ? 'week(s)'
                : 'month(s)'}
          </label>

          {rule.frequency === 'WEEKLY' && (
            <div className={styles.weekdayPicker} role="group" aria-label="Repeat on">
              {WEEKDAY_PICKER_ORDER.map((day) => {
                const on = rule.weekdays?.includes(day) ?? false;
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    disabled={!canEdit}
                    className={cx(styles.weekday, on && styles.weekdayOn)}
                    onClick={() => toggleWeekday(day)}
                  >
                    {WEEKDAY_SHORT[day].slice(0, 2)}
                  </button>
                );
              })}
            </div>
          )}

          <label className={styles.recurrenceLine}>
            Until
            <input
              type="date"
              className={styles.inlineInput}
              value={rule.end_date?.slice(0, 10) ?? ''}
              min={rule.anchor_date}
              disabled={!canEdit}
              aria-label="Repeat until"
              onChange={(e) => save({ end_date: e.target.value || null })}
            />
          </label>

          <p className={styles.recurrenceHint}>
            {describeRecurrence(rule)}.{' '}
            {task.recurrence_next_date
              ? `Next copy due ${formatShortDate(task.recurrence_next_date)}.`
              : 'No more copies scheduled.'}
          </p>
        </>
      )}
    </div>
  );
};
