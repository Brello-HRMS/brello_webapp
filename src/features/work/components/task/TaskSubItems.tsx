import { useState } from 'react';
import { Plus } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useCreateWorkTask } from '../../hooks/useWorkTaskMutations';
import { useTaskStatusChange } from '../../hooks/useTaskStatusChange';
import { cx } from '../../utils/cx';
import { MemberAvatar, ProgressBar, StatusPill } from '../shared/WorkBadges';
import { ResolutionModal } from '../shared/ResolutionModal';
import { BlockedDoneDialog } from '../shared/BlockedDoneDialog';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskSubItemsProps {
  projectId: string;
  parent: WorkTask;
  subItems: WorkTask[];
  canCreate: boolean;
  canEdit: boolean;
  onOpenTask: (taskId: string) => void;
  /** Start with the "new sub-item" input open (added from the drawer's "+ Add" menu) */
  autoAdd?: boolean;
}

export const TaskSubItems = ({
  projectId,
  parent,
  subItems,
  canCreate,
  canEdit,
  onOpenTask,
  autoAdd = false,
}: TaskSubItemsProps) => {
  const { statuses, statusById, memberById, doneStatusIds } = useWorkBoard(projectId);
  const createTask = useCreateWorkTask(projectId);
  const { changeStatus, resolutionPrompt, blockedPrompt } = useTaskStatusChange(
    projectId,
    statusById,
  );
  const [draft, setDraft] = useState('');
  const [isAdding, setIsAdding] = useState(autoAdd && canCreate);

  const firstDone = statuses.find((s) => s.category === 'DONE');
  const firstOpen =
    statuses.find((s) => s.is_default) ?? statuses.find((s) => s.category === 'TODO');
  const doneCount = subItems.filter((s) => doneStatusIds.has(s.status_id)).length;

  function handleAdd() {
    const title = draft.trim();
    if (!title) return;
    createTask.mutate(
      { title, parent_task_id: parent.id, sprint_id: parent.sprint_id, epic_id: parent.epic_id },
      { onSuccess: () => setDraft('') },
    );
  }

  function toggleDone(item: WorkTask) {
    const target = doneStatusIds.has(item.status_id) ? firstOpen : firstDone;
    if (target) changeStatus(item, target.id);
  }

  if (!subItems.length && !canCreate) return null;

  return (
    <section className={styles.section} aria-labelledby="task-subitems-heading">
      <div className={styles.sectionHeader}>
        <h3 id="task-subitems-heading" className={styles.sectionTitle}>
          Sub-items
        </h3>
        {subItems.length > 0 && (
          <span className={styles.sectionProgress}>
            <ProgressBar done={doneCount} total={subItems.length} />
          </span>
        )}
      </div>

      {subItems.length > 0 && (
        <ul className={styles.subList}>
          {subItems.map((item) => {
            const isDone = doneStatusIds.has(item.status_id);
            return (
              <li key={item.id} className={styles.subItem}>
                <input
                  type="checkbox"
                  checked={isDone}
                  disabled={!canEdit}
                  onChange={() => toggleDone(item)}
                  aria-label={`Mark ${item.task_key} ${isDone ? 'not done' : 'done'}`}
                />
                <button
                  type="button"
                  className={styles.subItemMain}
                  onClick={() => onOpenTask(item.id)}
                >
                  <span className={styles.subKey}>{item.task_key}</span>
                  <span className={cx(styles.subTitle, isDone && styles.subTitleDone)}>
                    {item.title}
                  </span>
                </button>
                <StatusPill status={statusById.get(item.status_id)} />
                <MemberAvatar
                  member={item.assignee_id ? memberById.get(item.assignee_id) : null}
                  size="xs"
                />
              </li>
            );
          })}
        </ul>
      )}

      {canCreate &&
        (isAdding ? (
          <form
            className={styles.inlineForm}
            onSubmit={(e) => {
              e.preventDefault();
              handleAdd();
            }}
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Sub-item title"
              aria-label="New sub-item title"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setIsAdding(false);
                }
              }}
            />
            <button type="submit" disabled={!draft.trim() || createTask.isPending}>
              Add
            </button>
          </form>
        ) : (
          <button type="button" className={styles.addLink} onClick={() => setIsAdding(true)}>
            <Plus size={14} aria-hidden /> Add sub-item
          </button>
        ))}

      <ResolutionModal {...resolutionPrompt} />
      <BlockedDoneDialog {...blockedPrompt} />
    </section>
  );
};
