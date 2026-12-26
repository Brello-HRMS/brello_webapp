import { Fragment, memo, type CSSProperties, type ReactNode } from 'react';
import { ListChecks } from 'lucide-react';

import { formatCustomValue } from '../../utils/customFields';
import {
  formatMinutes,
  formatRelative,
  formatShortDate,
  getDueState,
} from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { useWorkSchema } from '../../hooks/useWorkSchema';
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

import type { ListColumn } from './listColumns';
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
  /** Columns after the title, in order */
  columns: ListColumn[];
  /** grid-template-columns and min-width shared with the header */
  gridStyle: CSSProperties;
  memberById: Map<string, WorkTeamMember>;
  sprintName: string | undefined;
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
  columns,
  gridStyle,
  memberById,
  sprintName,
}: ListRowProps) => {
  const dueState = getDueState(task.due_date, isDone);
  const schema = useWorkSchema();
  const hasColumn = (id: string) => columns.some((c) => c.def.id === id);

  const renderCell = (column: ListColumn): ReactNode => {
    const id = column.def.id;
    switch (id) {
      case 'status':
        return (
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
        );
      case 'assignee':
        return (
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
        );
      case 'priority':
        return (
          <span role="cell" className={styles.cell}>
            <PickerMenu
              value={task.priority}
              disabled={!canEdit}
              options={schema.priorityOrder.map((p) => ({
                value: p,
                label: schema.priorityMeta(p).label,
                icon: <PriorityIcon priority={p} />,
              }))}
              onChange={(priority) =>
                onUpdate(task.id, { priority: priority as WorkTask['priority'] })
              }
              trigger={() => <PriorityIcon priority={task.priority} withLabel />}
              ariaLabel={`Priority of ${task.task_key}`}
            />
          </span>
        );
      case 'due':
        return (
          <span role="cell" className={styles.cell} onClick={(e) => e.stopPropagation()}>
            <input
              type="date"
              data-placeholder="—"
              className={cx(styles.dateInput, styles[`due_${dueState}`])}
              value={task.due_date ?? ''}
              disabled={!canEdit}
              onChange={(e) => onUpdate(task.id, { due_date: e.target.value || null })}
              aria-label={`Due date of ${task.task_key}`}
            />
          </span>
        );
      case 'points':
        return (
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
        );
      case 'start':
        return (
          <span role="cell" className={styles.cell} onClick={(e) => e.stopPropagation()}>
            <input
              type="date"
              data-placeholder="—"
              className={styles.dateInput}
              value={task.start_date ?? ''}
              max={task.due_date ?? undefined}
              disabled={!canEdit}
              onChange={(e) => onUpdate(task.id, { start_date: e.target.value || null })}
              aria-label={`Start date of ${task.task_key}`}
            />
          </span>
        );
      case 'type':
        return (
          <span role="cell" className={styles.cell}>
            <PickerMenu
              value={task.task_type}
              disabled={!canEdit || task.task_type === 'SUB_ITEM'}
              options={schema.creatableTypes.map((t) => ({
                value: t,
                label: schema.typeMeta(t).label,
                icon: <TaskTypeIcon type={t} size={12} />,
              }))}
              onChange={(type) => onUpdate(task.id, { task_type: type })}
              trigger={() => <TaskTypeIcon type={task.task_type} withLabel />}
              ariaLabel={`Type of ${task.task_key}`}
            />
          </span>
        );
      case 'sprint':
        return <TextCell text={sprintName ?? (task.sprint_id ? '' : 'Backlog')} />;
      case 'epic':
        return <TextCell text={epic?.title ?? ''} />;
      case 'labels':
        return (
          <span role="cell" className={cx(styles.cell, styles.cellChips)}>
            {task.labels.map((l) => (
              <LabelChip key={l} label={l} />
            ))}
          </span>
        );
      case 'reporter':
        return (
          <span role="cell" className={styles.cell}>
            <MemberAvatar member={memberById.get(task.reporter_id)} size="sm" withName />
          </span>
        );
      case 'logged':
        return (
          <TextCell text={task.logged_minutes ? formatMinutes(task.logged_minutes) : ''} numeric />
        );
      case 'created':
        return <TextCell text={formatShortDate(task.created_at)} />;
      case 'updated':
        return <TextCell text={formatRelative(task.updated_at)} />;
      default: {
        const field = column.def.field;
        if (!field) return <span role="cell" />;
        const value = task.custom_values?.[field.key];
        const text =
          field.field_type === 'BOOLEAN'
            ? value === true
              ? 'Yes'
              : ''
            : formatCustomValue(field, value);
        return <TextCell text={text} numeric={column.def.numeric} />;
      }
    }
  };

  return (
    <div
      role="row"
      className={cx(styles.row, selected && styles.rowSelected)}
      style={gridStyle}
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
        {/* Shown inline unless they have their own column */}
        {epic && !hasColumn('epic') && <span className={styles.epicTag}>{epic.title}</span>}
        {!hasColumn('labels') &&
          task.labels.slice(0, 2).map((l) => <LabelChip key={l} label={l} />)}
      </span>

      {columns.map((column) => (
        <Fragment key={column.def.id}>{renderCell(column)}</Fragment>
      ))}
    </div>
  );
};

/** Read-only cell; empty values show a dash */
const TextCell = ({ text, numeric = false }: { text: string; numeric?: boolean }) => (
  <span
    role="cell"
    className={cx(styles.cell, styles.cellMuted, styles.cellText, numeric && styles.cellNumber)}
    title={text || undefined}
  >
    {text || '—'}
  </span>
);

export const ListRow = memo(ListRowComponent);
