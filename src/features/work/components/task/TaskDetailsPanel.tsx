import { useMemo, useState, type ReactNode } from 'react';
import { Layers, Plus } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkSprints } from '../../hooks/useWorkProjectResources';
import { useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { formatLongDate, formatRelative } from '../../utils/workFormat';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { CustomFieldInput } from '../shared/CustomFieldInput';
import { LabelEditor } from '../shared/LabelEditor';
import { PickerMenu } from '../shared/PickerMenu';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';

import { TaskRecurrence } from './TaskRecurrence';
import { TaskTimeTracking } from './TaskTimeTracking';
import { TaskWatchers } from './TaskWatchers';
import styles from './TaskDrawer.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkTask } from '../../types/workTypes';

interface TaskDetailsPanelProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
}

const hasValue = (v: unknown) =>
  v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

/**
 * Assignee, due date and priority are always shown. Other fields appear when
 * they have a value; the rest are one click away under "+ Add field".
 * Remount per task (key={task.id}) so revealed fields reset.
 */
export const TaskDetailsPanel = ({ projectId, task, canEdit }: TaskDetailsPanelProps) => {
  const { board, memberById, epics, labels, sprintsEnabled } = useWorkBoard(projectId);
  const { data: sprints = [] } = useWorkSprints(projectId);
  const updateTask = useUpdateWorkTask(projectId);
  const schema = useWorkSchema();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const customFields = board?.customFields ?? [];

  const show = (id: string, isSet: boolean) => isSet || revealed.has(id);
  const reveal = (id: string) => setRevealed((prev) => new Set(prev).add(id));

  const optionalFields: Array<{ id: string; label: string; visible: boolean; available: boolean }> =
    [
      {
        id: 'type',
        label: 'Type',
        visible: show('type', task.task_type !== 'TASK'),
        available: task.task_type !== 'SUB_ITEM',
      },
      {
        id: 'sprint',
        label: 'Sprint',
        visible: show('sprint', !!task.sprint_id),
        available: sprintsEnabled,
      },
      {
        id: 'epic',
        label: 'Epic',
        visible: show('epic', !!task.epic_id),
        available: task.task_type !== 'EPIC',
      },
      {
        id: 'points',
        label: 'Story points',
        visible: show('points', task.story_points !== null),
        available: sprintsEnabled,
      },
      {
        id: 'start',
        label: 'Start date',
        visible: show('start', !!task.start_date),
        available: true,
      },
      {
        id: 'repeat',
        label: 'Repeat',
        visible: show('repeat', !!task.recurrence),
        available: !task.parent_task_id,
      },
      {
        id: 'labels',
        label: 'Labels',
        visible: show('labels', (task.labels ?? []).length > 0),
        available: true,
      },
      ...customFields.map((f) => ({
        id: `cf:${f.id}`,
        label: f.label,
        visible: show(`cf:${f.id}`, f.is_required || hasValue(task.custom_values?.[f.key])),
        available: true,
      })),
      {
        id: 'time',
        label: 'Time tracking',
        visible: show('time', task.logged_minutes > 0),
        available: true,
      },
    ];
  const isVisible = (id: string) =>
    optionalFields.some((f) => f.id === id && f.available && f.visible);
  const addable = optionalFields.filter((f) => f.available && !f.visible);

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

        <Row label="Due date">
          <input
            type="date"
            data-placeholder="Add date"
            className={styles.inlineInput}
            value={task.due_date ?? ''}
            min={task.start_date ?? undefined}
            disabled={!canEdit}
            aria-label="Due date"
            onChange={(e) => update({ due_date: e.target.value || null })}
          />
        </Row>

        <Row label="Priority">
          <PickerMenu
            value={task.priority}
            disabled={!canEdit}
            options={schema.priorityOrder.map((p) => ({
              value: p,
              label: schema.priorityMeta(p).label,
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

        {isVisible('type') && (
          <Row label="Type">
            <PickerMenu
              value={task.task_type}
              disabled={!canEdit}
              options={schema.creatableTypes.map((t) => ({
                value: t,
                label: schema.typeMeta(t).label,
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

        {isVisible('sprint') && (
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
        )}

        {isVisible('epic') && (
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

        {isVisible('points') && (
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
        )}

        {isVisible('start') && (
          <Row label="Start date">
            <input
              type="date"
              data-placeholder="Add date"
              className={styles.inlineInput}
              value={task.start_date ?? ''}
              max={task.due_date ?? undefined}
              disabled={!canEdit}
              aria-label="Start date"
              onChange={(e) => update({ start_date: e.target.value || null })}
            />
          </Row>
        )}

        {isVisible('repeat') && (
          <Row label="Repeat">
            <TaskRecurrence
              task={task}
              canEdit={canEdit}
              onChange={(recurrence) => update({ recurrence })}
            />
          </Row>
        )}

        {isVisible('labels') && (
          <Row label="Labels">
            <LabelEditor
              value={task.labels ?? []}
              suggestions={labels}
              disabled={!canEdit}
              onChange={(next) => update({ labels: next })}
            />
          </Row>
        )}

        {customFields
          .filter((field) => isVisible(`cf:${field.id}`))
          .map((field) => (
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

        {canEdit && addable.length > 0 && (
          <PickerMenu
            value={null}
            options={addable.map((f) => ({ value: f.id, label: f.label }))}
            onChange={reveal}
            ariaLabel="Add a field"
            className={styles.addFieldPicker}
            trigger={() => (
              <span className={styles.addLink}>
                <Plus size={14} aria-hidden /> Add field
              </span>
            )}
          />
        )}
      </div>

      <TaskWatchers projectId={projectId} task={task} canEdit={canEdit} />

      {isVisible('time') && (
        <TaskTimeTracking
          projectId={projectId}
          task={task}
          canEdit={canEdit}
          startOpen={task.logged_minutes === 0}
        />
      )}

      <p className={styles.timestamps}>
        Created by {memberById.get(task.reporter_id)?.name ?? 'a former member'} on{' '}
        {formatLongDate(task.created_at)} · Updated {formatRelative(task.updated_at)}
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
