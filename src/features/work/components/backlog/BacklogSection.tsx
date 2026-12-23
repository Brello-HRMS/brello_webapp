import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CheckCircle2, ChevronDown, ChevronRight, Pencil, Play, Plus, Trash2 } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';
import { cx } from '../../utils/cx';
import { formatShortDate } from '../../utils/workFormat';
import { ProgressBar } from '../shared/WorkBadges';

import { BacklogRowContent, SortableBacklogRow, type BacklogRowData } from './BacklogRow';
import { toSectionDropId, type SprintTotals } from './backlogUtils';
import styles from './Backlog.module.scss';

import type { PickerOption } from '../shared/PickerMenu';
import type { WorkSprint } from '../../types/workTypes';

interface BacklogSectionProps {
  sectionId: string;
  /** null for the backlog section */
  sprint: WorkSprint | null;
  rows: BacklogRowData[];
  /** Totals over every task in the section, regardless of filters */
  totals: SprintTotals;
  isFiltered: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  isDropTarget: boolean;
  readOnly?: boolean;
  canEdit: boolean;
  canCreate: boolean;
  /** Set when another sprint is already active, to explain why Start is disabled */
  startBlockedReason?: string;
  moveOptions: PickerOption[];
  onMoveTask: (taskId: string, sectionId: string) => void;
  onOpenTask: (taskId: string) => void;
  /** Creates a task from the inline title input */
  onQuickCreate: (title: string) => Promise<unknown>;
  /** Opens the full create form */
  onCreateTask: () => void;
  onStartSprint?: () => void;
  onCompleteSprint?: () => void;
  onEditSprint?: () => void;
  onDeleteSprint?: () => void;
  isStarting?: boolean;
}

const SPRINT_STATUS_LABEL: Record<WorkSprint['sprint_status'], string> = {
  ACTIVE: 'Active',
  PLANNED: 'Planned',
  COMPLETED: 'Completed',
};

export const BacklogSection = ({
  sectionId,
  sprint,
  rows,
  totals,
  isFiltered,
  collapsed,
  onToggleCollapsed,
  isDropTarget,
  readOnly = false,
  canEdit,
  canCreate,
  startBlockedReason,
  moveOptions,
  onMoveTask,
  onOpenTask,
  onQuickCreate,
  onCreateTask,
  onStartSprint,
  onCompleteSprint,
  onEditSprint,
  onDeleteSprint,
  isStarting = false,
}: BacklogSectionProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleQuickCreate() {
    const value = draft.trim();
    if (!value || isSaving) return;
    setIsSaving(true);
    try {
      await onQuickCreate(value);
      setDraft('');
    } catch {
      // The mutation hook already showed the error; keep the text so it can be retried
    } finally {
      setIsSaving(false);
    }
  }

  const { setNodeRef } = useDroppable({ id: toSectionDropId(sectionId), disabled: readOnly });
  const title = sprint?.name ?? 'Backlog';
  const dateRange =
    sprint?.start_date || sprint?.end_date
      ? `${formatShortDate(sprint.start_date) || '…'} – ${formatShortDate(sprint.end_date) || '…'}`
      : null;
  const countLabel = isFiltered
    ? `${rows.length} of ${totals.count} tasks`
    : `${totals.count} ${totals.count === 1 ? 'task' : 'tasks'}`;

  return (
    <section
      className={cx(
        styles.section,
        sprint?.sprint_status === 'ACTIVE' && styles.sectionActive,
        isDropTarget && styles.sectionDropTarget,
      )}
      aria-label={title}
    >
      <header className={styles.sectionHeader}>
        <button
          type="button"
          className={styles.collapseButton}
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        </button>

        <div className={styles.sectionTitleBlock}>
          <div className={styles.sectionTitleRow}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {sprint && (
              <span
                className={cx(styles.sprintStatus, styles[`sprintStatus_${sprint.sprint_status}`])}
              >
                {SPRINT_STATUS_LABEL[sprint.sprint_status]}
              </span>
            )}
            {dateRange && <span className={styles.sectionMeta}>{dateRange}</span>}
            <span className={styles.sectionMeta}>{countLabel}</span>
          </div>
          {sprint?.goal && <p className={styles.sprintGoal}>{sprint.goal}</p>}
        </div>

        <div className={styles.sectionStats}>
          {sprint?.sprint_status === 'COMPLETED' ? (
            <span className={styles.pointsSummary}>{sprint.completed_points} pts completed</span>
          ) : (
            <>
              <span className={styles.pointsSummary} title="Done / total story points">
                {totals.donePoints}/{totals.points} pts
              </span>
              {sprint && totals.count > 0 && (
                <span className={styles.sectionProgress}>
                  <ProgressBar done={totals.doneCount} total={totals.count} showLabel={false} />
                </span>
              )}
            </>
          )}

          {canEdit && sprint?.sprint_status === 'PLANNED' && onStartSprint && (
            <span title={startBlockedReason}>
              <Button
                size="sm"
                variant="outline"
                onClick={onStartSprint}
                disabled={!!startBlockedReason}
                isLoading={isStarting}
              >
                <Play size={13} aria-hidden className={styles.buttonIcon} />
                Start sprint
              </Button>
            </span>
          )}
          {canEdit && sprint?.sprint_status === 'ACTIVE' && onCompleteSprint && (
            <Button size="sm" onClick={onCompleteSprint}>
              <CheckCircle2 size={13} aria-hidden className={styles.buttonIcon} />
              Complete sprint
            </Button>
          )}
          {onEditSprint && (
            <button
              type="button"
              className={styles.iconButton}
              onClick={onEditSprint}
              aria-label={`Edit ${title}`}
              title="Edit sprint"
            >
              <Pencil size={14} />
            </button>
          )}
          {onDeleteSprint && (
            <button
              type="button"
              className={styles.iconButton}
              onClick={onDeleteSprint}
              aria-label={`Delete ${title}`}
              title="Delete sprint"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </header>

      {!collapsed && (
        <div ref={setNodeRef} className={styles.sectionBody}>
          <SortableContext
            items={rows.map((r) => r.task.id)}
            strategy={verticalListSortingStrategy}
            disabled={readOnly}
          >
            {rows.map((row) =>
              readOnly ? (
                <BacklogRowContent
                  key={row.task.id}
                  {...row}
                  onOpen={() => onOpenTask(row.task.id)}
                />
              ) : (
                <SortableBacklogRow
                  key={row.task.id}
                  {...row}
                  canEdit={canEdit}
                  moveOptions={moveOptions}
                  onMove={(target) => onMoveTask(row.task.id, target)}
                  onOpen={() => onOpenTask(row.task.id)}
                />
              ),
            )}
          </SortableContext>

          {rows.length === 0 && (
            <p className={styles.sectionEmpty}>
              {isFiltered
                ? 'No tasks match the current filters.'
                : sprint
                  ? 'Plan this sprint by dragging tasks here from the backlog.'
                  : 'Your backlog is empty. Everything is planned into sprints.'}
            </p>
          )}

          {!readOnly &&
            canCreate &&
            (isAdding ? (
              <form
                className={styles.quickAddForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleQuickCreate();
                }}
              >
                <input
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setIsAdding(false);
                      setDraft('');
                    }
                  }}
                  onBlur={() => {
                    if (!draft.trim()) setIsAdding(false);
                  }}
                  placeholder="Task title, then Enter"
                  aria-label={`New task in ${title}`}
                  disabled={isSaving}
                />
                <button
                  type="button"
                  className={styles.quickAddMore}
                  // Keep focus handling simple: mousedown fires before the input blurs
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setIsAdding(false);
                    setDraft('');
                    onCreateTask();
                  }}
                >
                  More options
                </button>
              </form>
            ) : (
              <button type="button" className={styles.quickAdd} onClick={() => setIsAdding(true)}>
                <Plus size={14} aria-hidden />
                Create task
              </button>
            ))}
        </div>
      )}
    </section>
  );
};
