import { Mail } from 'lucide-react';

import { cx } from '../../utils/cx';
import { formatRelative } from '../../utils/workFormat';
import { PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';

import { isEmailIntake, parseIntakeSender } from './triageUtils';
import styles from './Triage.module.scss';

import type { WorkTask, WorkTeamMember } from '../../types/workTypes';

interface TriageListProps {
  tasks: WorkTask[];
  selectedId: string | null;
  checkedIds: Set<string>;
  memberById: Map<string, WorkTeamMember>;
  selectable: boolean;
  onSelect: (taskId: string) => void;
  onToggleCheck: (taskId: string) => void;
  onToggleAll: () => void;
}

export const TriageList = ({
  tasks,
  selectedId,
  checkedIds,
  memberById,
  selectable,
  onSelect,
  onToggleCheck,
  onToggleAll,
}: TriageListProps) => {
  const allChecked = tasks.length > 0 && tasks.every((t) => checkedIds.has(t.id));

  return (
    <div className={styles.listPane}>
      {selectable && (
        <label className={styles.listHeader}>
          <input
            type="checkbox"
            checked={allChecked}
            onChange={onToggleAll}
            aria-label="Select all intake items"
          />
          <span>{checkedIds.size > 0 ? `${checkedIds.size} selected` : 'Select all'}</span>
        </label>
      )}

      <ul className={styles.list} aria-label="Intake items">
        {tasks.map((task) => {
          const sender = parseIntakeSender(task.description);
          const reporter = memberById.get(task.reporter_id);
          const source = isEmailIntake(task)
            ? (sender ?? 'Email')
            : (reporter?.name ?? 'Unknown reporter');
          return (
            <li key={task.id}>
              <div className={cx(styles.listItem, task.id === selectedId && styles.listItemActive)}>
                {selectable && (
                  <input
                    type="checkbox"
                    className={styles.itemCheck}
                    checked={checkedIds.has(task.id)}
                    onChange={() => onToggleCheck(task.id)}
                    aria-label={`Select ${task.task_key}`}
                  />
                )}
                <button
                  type="button"
                  className={styles.itemButton}
                  onClick={() => onSelect(task.id)}
                  aria-current={task.id === selectedId}
                >
                  <span className={styles.itemTop}>
                    <TaskTypeIcon type={task.task_type} size={12} />
                    <span className={styles.itemKey}>{task.task_key}</span>
                    <PriorityIcon priority={task.priority} size={14} />
                    <span className={styles.itemTime}>{formatRelative(task.created_at)}</span>
                  </span>
                  <span className={styles.itemTitle}>{task.title}</span>
                  <span className={styles.itemSource}>
                    {isEmailIntake(task) && <Mail size={12} aria-hidden />}
                    {source}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
