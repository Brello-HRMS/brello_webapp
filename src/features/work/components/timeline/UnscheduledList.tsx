import { useState } from 'react';
import moment from 'moment';
import { CalendarPlus, ChevronDown, ChevronRight } from 'lucide-react';

import { MemberAvatar, TaskTypeIcon } from '../shared/WorkBadges';

import { ISO } from './timelineUtils';
import styles from './Timeline.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkTask, WorkTeamMember } from '../../types/workTypes';

interface UnscheduledListProps {
  tasks: WorkTask[];
  memberById: Map<string, WorkTeamMember>;
  canEdit: boolean;
  onOpenTask: (taskId: string) => void;
  onSchedule: (taskId: string, payload: UpdateWorkTaskPayload) => void;
}

/** Items with neither a start nor a due date, so they cannot be drawn on the grid */
export const UnscheduledList = ({
  tasks,
  memberById,
  canEdit,
  onOpenTask,
  onSchedule,
}: UnscheduledListProps) => {
  const [open, setOpen] = useState(true);
  if (tasks.length === 0) return null;

  function scheduleThisWeek(taskId: string) {
    const today = moment().startOf('day');
    // Work week ends Friday; late in the week, give it the rest of the week
    const friday = today.clone().isoWeekday(5);
    const due = friday.isBefore(today) ? today.clone().isoWeekday(7) : friday;
    onSchedule(taskId, { start_date: today.format(ISO), due_date: due.format(ISO) });
  }

  return (
    <section className={styles.unscheduled} aria-label="Unscheduled items">
      <button
        type="button"
        className={styles.unscheduledToggle}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {open ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
        Unscheduled
        <span className={styles.unscheduledCount}>{tasks.length}</span>
      </button>

      {open && (
        <ul className={styles.unscheduledList}>
          {tasks.map((task) => (
            <li key={task.id} className={styles.unscheduledRow}>
              <TaskTypeIcon type={task.task_type} />
              <button
                type="button"
                className={styles.unscheduledTitle}
                onClick={() => onOpenTask(task.id)}
              >
                <span className={styles.rowKey}>{task.task_key}</span>
                <span>{task.title}</span>
              </button>
              <MemberAvatar
                member={task.assignee_id ? memberById.get(task.assignee_id) : null}
                size="xs"
              />
              {canEdit && (
                <span className={styles.unscheduledActions}>
                  <label className={styles.dateField}>
                    <span>Start</span>
                    <input
                      type="date"
                      defaultValue=""
                      data-placeholder="Add date"
                      onChange={(e) =>
                        e.target.value && onSchedule(task.id, { start_date: e.target.value })
                      }
                      aria-label={`Start date for ${task.task_key}`}
                    />
                  </label>
                  <label className={styles.dateField}>
                    <span>Due</span>
                    <input
                      type="date"
                      defaultValue=""
                      data-placeholder="Add date"
                      onChange={(e) =>
                        e.target.value && onSchedule(task.id, { due_date: e.target.value })
                      }
                      aria-label={`Due date for ${task.task_key}`}
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.scheduleButton}
                    onClick={() => scheduleThisWeek(task.id)}
                  >
                    <CalendarPlus size={14} aria-hidden />
                    This week
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
