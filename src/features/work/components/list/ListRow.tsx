import { memo } from 'react';
import { ListChecks } from 'lucide-react';

import { formatRelative, getDueState } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { PRIORITY_META, PRIORITY_ORDER } from '../../utils/workMeta';
import { PickerMenu } from '../shared/PickerMenu';
import { describeBlockers } from '../../utils/blockers';
import {
  BlockedMarker,
  FlagMarker,
  RepeatMarker,
  LabelChip,
  MemberAvatar,
  PriorityIcon,
  StatusPill,
  TaskTypeIcon,
} from '../shared/WorkBadges';

import styles from './List.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkTask, WorkTeamMember, WorkWorkflowStatus } from '../../types/workTypes';

export interface ListRowProps {
  task: WorkTask;
  statuses: WorkWorkflowStatus[];
  status: WorkWorkflowStatus | undefined;
  assignee: WorkTeamMember | undefined;
  members: WorkTeamMember[];
  epic: WorkTask | undefined;
  isDone: boolean;
  subItems: { done: number; total: number } | undefined;
  /** Open tasks blocking this one */
  blockedBy?: WorkTask[];
  selected: boolean;
  canEdit: boolean;
  onToggleSelect: (taskId: string) => void;
  onOpen: (taskId: string) => void;
  onStatusChange: (task: WorkTask, statusId: string) => void;
  onUpdate: (taskId: string, payload: UpdateWorkTaskPayload) => void;
  /** Story points column (Sprints mode only) */
  showPoints?: boolean;
}

const ListRowComponent = ({
  task,
  statuses,
  status,
  assignee,
  members,
  epic,
  isDone,
  subItems,
  blockedBy,
  selected,
  canEdit,
  onToggleSelect,
  onOpen,
  onStatusChange,
  onUpdate,
  showPoints = true,
}: ListRowProps) => {
  const dueState = getDueState(task.due_date, isDone);

  return (
    <div
      role="row"
      className={cx(styles.row, !showPoints && styles.noPoints, selected && styles.rowSelected)}
      onClick={() => onOpen(task.id)}
    >
      <span role="cell" className={styles.cellCheck} onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(task.id)}
          aria-label={`Select ${task.task_key}`}
        />
      </span>

      <span role="cell" className={styles.cellTitle}>
        <TaskTypeIcon type={task.task_type} />
        <span className={cx(styles.key, isDone && styles.keyDone)}>{task.task_key}</span>
        <span className={cx(styles.title, isDone && styles.titleDone)}>{task.title}</span>
        {task.is_flagged && <FlagMarker />}
        {(task.recurrence || task.recurrence_source_id) && (
          <RepeatMarker isCopy={!task.recurrence} />
        )}
        {!isDone && blockedBy && blockedBy.length > 0 && (
          <BlockedMarker blockerKeys={describeBlockers(blockedBy)} />
        )}
        {subItems && subItems.total > 0 && (
          <span className={styles.subCount} title="Sub-items done">
            <ListChecks size={12} aria-hidden />
            {subItems.done}/{subItems.total}
          </span>
        )}
        {epic && <span className={styles.epicTag}>{epic.title}</span>}
        {task.labels.slice(0, 2).map((l) => (
          <LabelChip key={l} label={l} />
        ))}
      </span>

      <span role="cell" className={styles.cell}>
        <PickerMenu
          value={task.status_id}
          disabled={!canEdit}
          options={statuses.map((s) => ({
            value: s.id,
            label: s.name,
            icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
          }))}
          onChange={(statusId) => onStatusChange(task, statusId)}
          trigger={() => <StatusPill status={status} />}
          ariaLabel={`Status of ${task.task_key}`}
        />
      </span>

      <span role="cell" className={styles.cell}>
        <PickerMenu
          value={task.assignee_id}
          disabled={!canEdit}
          searchable
          placeholder="Search people…"
          options={members.map((m) => ({
            value: m.id,
            label: m.name,
            icon: <MemberAvatar member={m} size="xs" />,
          }))}
          onChange={(assigneeId) => onUpdate(task.id, { assignee_id: assigneeId })}
          footer={(close) =>
            task.assignee_id ? (
              <button
                type="button"
                className={styles.menuAction}
                onClick={() => {
                  onUpdate(task.id, { assignee_id: null });
                  close();
                }}
              >
                Unassign
              </button>
            ) : null
          }
          trigger={() => <MemberAvatar member={assignee} size="sm" withName />}
          ariaLabel={`Assignee of ${task.task_key}`}
        />
      </span>

      <span role="cell" className={styles.cell}>
        <PickerMenu
          value={task.priority}
          disabled={!canEdit}
          options={PRIORITY_ORDER.map((p) => ({
            value: p,
            label: PRIORITY_META[p].label,
            icon: <PriorityIcon priority={p} />,
          }))}
          onChange={(priority) => onUpdate(task.id, { priority: priority as WorkTask['priority'] })}
          trigger={() => <PriorityIcon priority={task.priority} withLabel />}
          ariaLabel={`Priority of ${task.task_key}`}
        />
      </span>

      <span role="cell" className={styles.cell} onClick={(e) => e.stopPropagation()}>
        <input
          type="date"
          className={cx(styles.dateInput, styles[`due_${dueState}`])}
          value={task.due_date ?? ''}
          disabled={!canEdit}
          onChange={(e) => onUpdate(task.id, { due_date: e.target.value || null })}
          aria-label={`Due date of ${task.task_key}`}
        />
      </span>

      {showPoints && (
        <span
          role="cell"
          className={cx(styles.cell, styles.cellNumber)}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            key={String(task.story_points)}
            type="number"
            min={0}
            className={styles.pointsInput}
            defaultValue={task.story_points ?? ''}
            disabled={!canEdit}
            placeholder="—"
            aria-label={`Story points of ${task.task_key}`}
            onBlur={(e) => {
              const next = e.target.value === '' ? null : Number(e.target.value);
              if (next !== task.story_points) onUpdate(task.id, { story_points: next });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
        </span>
      )}

      <span role="cell" className={cx(styles.cell, styles.cellMuted)}>
        {formatRelative(task.updated_at)}
      </span>
    </div>
  );
};

export const ListRow = memo(ListRowComponent);
