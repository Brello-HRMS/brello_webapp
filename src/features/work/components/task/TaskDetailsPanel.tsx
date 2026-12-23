import { useMemo, type ReactNode } from 'react';
import { ChevronDown, Layers } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkSprints } from '../../hooks/useWorkProjectResources';
import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { isTransitionAllowed } from '../board/boardModel';
import { formatLongDate, formatRelative } from '../../utils/workFormat';
import {
  CREATABLE_TASK_TYPES,
  PRIORITY_META,
  PRIORITY_ORDER,
  TASK_TYPE_META,
} from '../../utils/workMeta';
import { CustomFieldInput } from '../shared/CustomFieldInput';
import { LabelEditor } from '../shared/LabelEditor';
import { PickerMenu } from '../shared/PickerMenu';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';

import { TaskRecurrence } from './TaskRecurrence';
import { TaskTimeTracking } from './TaskTimeTracking';
import styles from './TaskDrawer.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkTask } from '../../types/workTypes';

interface TaskDetailsPanelProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
  onStatusChange: (statusId: string) => void;
}

export const TaskDetailsPanel = ({
  projectId,
  task,
  canEdit,
  onStatusChange,
}: TaskDetailsPanelProps) => {
  const { board, statuses, statusById, memberById, epics, labels } = useWorkBoard(projectId);
  const { data: sprints = [] } = useWorkSprints(projectId);
  const updateTask = useUpdateWorkTask(projectId);

  const status = statusById.get(task.status_id);
  const members = useMemo(() => board?.teamMembers ?? [], [board?.teamMembers]);
  const update = (payload: UpdateWorkTaskPayload) =>
    updateTask.mutate({ taskId: task.id, payload });

  const clearFooter =
    (label: string, payload: UpdateWorkTaskPayload, show: boolean) => (close: () => void) =>
      show ? (
        <button
          type="button"
          className={styles.menuAction}
          onClick={() => {
            update(payload);
            close();
          }}
        >
          {label}
        </button>
      ) : null;

  return (
    <aside className={styles.side} aria-label="Details">
      <PickerMenu
        value={task.status_id}
        disabled={!canEdit}
        options={statuses.map((s) => ({
          value: s.id,
          label: s.name,
          hint: isTransitionAllowed(status, s.id) ? undefined : 'Not allowed from current status',
          disabled: !isTransitionAllowed(status, s.id),
          icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
        }))}
        onChange={onStatusChange}
        className={styles.statusPicker}
        trigger={() => (
          <span
            className={styles.statusButton}
            style={{ backgroundColor: status?.color ?? '#64748b' }}
          >
            {status?.name ?? 'No status'}
            {canEdit && <ChevronDown size={16} aria-hidden />}
          </span>
        )}
      />
      {task.resolution && <p className={styles.resolution}>Resolution: {task.resolution}</p>}

      <div className={styles.detailsCard}>
        <h3 className={styles.detailsTitle}>Details</h3>

        <Row label="Assignee">
          <PickerMenu
            value={task.assignee_id}
            disabled={!canEdit}
            searchable
            placeholder="Search people…"
            options={members.map((m) => ({
              value: m.id,
              label: m.name,
              hint: m.email,
              icon: <MemberAvatar member={m} size="xs" />,
            }))}
            onChange={(v) => update({ assignee_id: v })}
            footer={clearFooter('Unassign', { assignee_id: null }, !!task.assignee_id)}
            trigger={() => (
              <span className={styles.valueButton}>
                <MemberAvatar
                  member={task.assignee_id ? memberById.get(task.assignee_id) : null}
                  size="sm"
                  withName
                />
              </span>
            )}
          />
        </Row>

        <Row label="Reporter">
          <span className={styles.valueStatic}>
            <MemberAvatar member={memberById.get(task.reporter_id)} size="sm" withName />
          </span>
        </Row>

        <Row label="Priority">
          <PickerMenu
            value={task.priority}
            disabled={!canEdit}
            options={PRIORITY_ORDER.map((p) => ({
              value: p,
              label: PRIORITY_META[p].label,
              icon: <PriorityIcon priority={p} />,
            }))}
            onChange={(v) => update({ priority: v as WorkTask['priority'] })}
            trigger={() => (
              <span className={styles.valueButton}>
                <PriorityIcon priority={task.priority} withLabel />
              </span>
            )}
          />
        </Row>

        {task.task_type !== 'SUB_ITEM' && (
          <Row label="Type">
            <PickerMenu
              value={task.task_type}
              disabled={!canEdit}
              options={CREATABLE_TASK_TYPES.map((t) => ({
                value: t,
                label: TASK_TYPE_META[t].label,
                icon: <TaskTypeIcon type={t} size={12} />,
              }))}
              onChange={(v) => update({ task_type: v as WorkTask['task_type'] })}
              trigger={() => (
                <span className={styles.valueButton}>
                  <TaskTypeIcon type={task.task_type} withLabel />
                </span>
              )}
            />
          </Row>
        )}

        <Row label="Sprint">
          <PickerMenu
            value={task.sprint_id}
            disabled={!canEdit}
            emptyText="No open sprints"
            options={sprints
              .filter((s) => s.sprint_status !== 'COMPLETED' || s.id === task.sprint_id)
              .map((s) => ({
                value: s.id,
                label: s.name,
                hint:
                  s.sprint_status === 'ACTIVE'
                    ? 'Active'
                    : s.sprint_status === 'PLANNED'
                      ? 'Planned'
                      : 'Completed',
              }))}
            onChange={(v) => update({ sprint_id: v })}
            footer={clearFooter('Move to backlog', { sprint_id: null }, !!task.sprint_id)}
            trigger={() => (
              <span className={styles.valueButton}>
                <Layers size={14} aria-hidden />
                {sprints.find((s) => s.id === task.sprint_id)?.name ?? (
                  <span className={styles.placeholder}>Backlog</span>
                )}
              </span>
            )}
          />
        </Row>

        {task.task_type !== 'EPIC' && (
          <Row label="Epic">
            <PickerMenu
              value={task.epic_id}
              disabled={!canEdit}
              searchable
              emptyText="No epics yet"
              options={epics.map((e) => ({
                value: e.id,
                label: e.title,
                hint: e.task_key,
                icon: <TaskTypeIcon type="EPIC" size={12} />,
              }))}
              onChange={(v) => update({ epic_id: v })}
              footer={clearFooter('Remove epic', { epic_id: null }, !!task.epic_id)}
              trigger={() => (
                <span className={styles.valueButton}>
                  {task.epic_id ? (
                    <span className={styles.epicTag}>
                      {epics.find((e) => e.id === task.epic_id)?.title ?? 'Epic'}
                    </span>
                  ) : (
                    <span className={styles.placeholder}>None</span>
                  )}
                </span>
              )}
            />
          </Row>
        )}

        <Row label="Story points">
          <input
            key={`sp-${task.story_points}`}
            type="number"
            min={0}
            max={999}
            className={styles.inlineInput}
            defaultValue={task.story_points ?? ''}
            disabled={!canEdit}
            placeholder="None"
            aria-label="Story points"
            onBlur={(e) => {
              const next = e.target.value === '' ? null : Number(e.target.value);
              if (next !== task.story_points) update({ story_points: next });
            }}
          />
        </Row>

        <Row label="Start date">
          <input
            type="date"
            className={styles.inlineInput}
            value={task.start_date ?? ''}
            max={task.due_date ?? undefined}
            disabled={!canEdit}
            aria-label="Start date"
            onChange={(e) => update({ start_date: e.target.value || null })}
          />
        </Row>

        <Row label="Due date">
          <input
            type="date"
            className={styles.inlineInput}
            value={task.due_date ?? ''}
            min={task.start_date ?? undefined}
            disabled={!canEdit}
            aria-label="Due date"
            onChange={(e) => update({ due_date: e.target.value || null })}
          />
        </Row>

        {!task.parent_task_id && (
          <Row label="Repeat">
            <TaskRecurrence
              task={task}
              canEdit={canEdit}
              onChange={(recurrence) => update({ recurrence })}
            />
          </Row>
        )}

        <Row label="Labels">
          <LabelEditor
            value={task.labels ?? []}
            suggestions={labels}
            disabled={!canEdit}
            onChange={(next) => update({ labels: next })}
          />
        </Row>
      </div>

      {(board?.customFields.length ?? 0) > 0 && (
        <div className={styles.detailsCard}>
          <h3 className={styles.detailsTitle}>Fields</h3>
          {board?.customFields.map((field) => (
            <Row key={field.id} label={field.label + (field.is_required ? ' *' : '')}>
              <CustomFieldInput
                field={field}
                value={task.custom_values?.[field.key]}
                disabled={!canEdit}
                commitOnBlur
                onChange={(value) => update({ custom_values: { [field.key]: value } })}
              />
            </Row>
          ))}
        </div>
      )}

      <TaskTimeTracking projectId={projectId} task={task} canEdit={canEdit} />

      <p className={styles.timestamps}>
        Created {formatLongDate(task.created_at)} · Updated {formatRelative(task.updated_at)}
      </p>
    </aside>
  );
};

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={styles.detailRow}>
    <span className={styles.detailLabel}>{label}</span>
    <div className={styles.detailValue}>{children}</div>
  </div>
);
