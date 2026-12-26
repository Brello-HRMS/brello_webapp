import { useState, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';

import { cx } from '../../utils/cx';

import styles from './Board.module.scss';

import type { WorkTask, WorkWorkflowStatus } from '../../types/workTypes';

interface BoardColumnProps {
  id: string;
  status: WorkWorkflowStatus;
  tasks: WorkTask[];
  /** Header is only rendered in the first swimlane (or when there are no lanes) */
  showHeader: boolean;
  /** Total cards in this status across all lanes — for the WIP limit */
  statusTotal: number;
  /** The card being dragged cannot move into this status */
  isBlockedTarget: boolean;
  canCreate: boolean;
  onQuickAdd: (title: string) => Promise<void>;
  renderCard: (task: WorkTask) => ReactNode;
}

export const BoardColumn = ({
  id,
  status,
  tasks,
  showHeader,
  statusTotal,
  isBlockedTarget,
  canCreate,
  onQuickAdd,
  renderCard,
}: BoardColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id, data: { containerId: id, type: 'column' } });
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const overLimit = status.wip_limit !== null && statusTotal > status.wip_limit;
  const atLimit = status.wip_limit !== null && statusTotal === status.wip_limit;

  async function handleSubmit() {
    const title = draft.trim();
    if (!title) {
      setIsAdding(false);
      return;
    }
    setIsSaving(true);
    try {
      await onQuickAdd(title);
      setDraft('');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className={cx(
        styles.column,
        overLimit && styles.columnOverLimit,
        isBlockedTarget && styles.columnBlocked,
        isOver && !isBlockedTarget && styles.columnOver,
      )}
    >
      {showHeader && (
        <header className={styles.columnHeader}>
          <span className={styles.columnDot} style={{ backgroundColor: status.color }} />
          <h3 className={styles.columnTitle}>{status.name}</h3>
          <span
            className={cx(styles.columnCount, overLimit && styles.columnCountOver)}
            title={
              status.wip_limit !== null
                ? `${statusTotal} of ${status.wip_limit} (WIP limit)`
                : `${statusTotal} ${statusTotal === 1 ? 'task' : 'tasks'}`
            }
          >
            {statusTotal}
            {status.wip_limit !== null && `/${status.wip_limit}`}
          </span>
          {overLimit && <span className={styles.wipWarning}>Over WIP limit</span>}
          {atLimit && !overLimit && <span className={styles.wipNote}>At limit</span>}
          {canCreate && (
            <button
              type="button"
              className={styles.columnAction}
              onClick={() => setIsAdding(true)}
              aria-label={`Add a task to ${status.name}`}
              title="Add task"
            >
              <Plus size={16} aria-hidden />
            </button>
          )}
        </header>
      )}

      <div ref={setNodeRef} className={styles.columnBody}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => renderCard(task))}
        </SortableContext>

        {isBlockedTarget && (
          <p className={styles.blockedHint}>Workflow does not allow moving here</p>
        )}

        {canCreate &&
          (isAdding ? (
            <div className={styles.quickAdd}>
              <textarea
                autoFocus
                rows={2}
                value={draft}
                disabled={isSaving}
                placeholder="What needs to be done?"
                aria-label={`New task in ${status.name}`}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                  if (e.key === 'Escape') {
                    setIsAdding(false);
                    setDraft('');
                  }
                }}
                onBlur={() => {
                  if (!draft.trim()) setIsAdding(false);
                }}
              />
              <span className={styles.quickAddHint}>Enter to create · Esc to cancel</span>
            </div>
          ) : (
            <button type="button" className={styles.addButton} onClick={() => setIsAdding(true)}>
              <Plus size={14} aria-hidden />
              Add task
            </button>
          ))}
      </div>
    </div>
  );
};
