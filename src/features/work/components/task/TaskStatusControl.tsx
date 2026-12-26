import { Check, ChevronDown } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { isTransitionAllowed } from '../board/boardModel';
import { PickerMenu } from '../shared/PickerMenu';
import { RESOLUTIONS } from '../shared/ResolutionModal';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskStatusControlProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
  onStatusChange: (statusId: string) => void;
  /** Close with a resolution other than "Done" (Won't do, Duplicate…) */
  onCloseAs: (statusId: string) => void;
}

/** The task's status as the main control under its title, plus how it was resolved. */
export const TaskStatusControl = ({
  projectId,
  task,
  canEdit,
  onStatusChange,
  onCloseAs,
}: TaskStatusControlProps) => {
  const { statuses, statusById } = useWorkBoard(projectId);
  const updateTask = useUpdateWorkTask(projectId);
  const status = statusById.get(task.status_id);
  const isDone = status?.category === 'DONE';
  const closeTarget = statuses.find(
    (s) => s.category === 'DONE' && s.id !== task.status_id && isTransitionAllowed(status, s.id),
  );

  return (
    <div className={styles.statusRow}>
      <PickerMenu
        value={task.status_id}
        disabled={!canEdit}
        ariaLabel="Change status"
        options={statuses.map((s) => ({
          value: s.id,
          label: s.name,
          hint: isTransitionAllowed(status, s.id) ? undefined : 'Not allowed from current status',
          disabled: !isTransitionAllowed(status, s.id),
          icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
        }))}
        onChange={onStatusChange}
        footer={
          !isDone && closeTarget
            ? (close) => (
                <button
                  type="button"
                  className={styles.menuAction}
                  onClick={() => {
                    close();
                    onCloseAs(closeTarget.id);
                  }}
                >
                  Close as won&apos;t do, duplicate…
                </button>
              )
            : undefined
        }
        className={styles.statusPicker}
        trigger={() => (
          <span
            className={styles.statusButton}
            style={{ backgroundColor: status?.color ?? 'var(--color-gray-500)' }}
          >
            {status?.name ?? 'No status'}
            {canEdit && <ChevronDown size={16} aria-hidden />}
          </span>
        )}
      />

      {canEdit && !isDone && closeTarget && (
        <button
          type="button"
          className={styles.markDone}
          onClick={() => onStatusChange(closeTarget.id)}
        >
          <Check size={16} aria-hidden />
          Mark done
        </button>
      )}

      {task.resolution && (
        <PickerMenu
          value={task.resolution}
          disabled={!canEdit}
          ariaLabel="Change resolution"
          options={RESOLUTIONS.map((r) => ({ value: r, label: r }))}
          onChange={(resolution) => updateTask.mutate({ taskId: task.id, payload: { resolution } })}
          trigger={() => <span className={styles.resolution}>Resolution: {task.resolution}</span>}
        />
      )}
    </div>
  );
};
