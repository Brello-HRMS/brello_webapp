import { useCallback, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Rows3 } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkSprints } from '../../hooks/useWorkProjectResources';
import { useBulkDeleteWorkTasks, useBulkUpdateWorkTasks } from '../../hooks/useWorkTaskMutations';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useTaskStatusChange } from '../../hooks/useTaskStatusChange';
import {
  countActiveFilters,
  matchesFilters,
  sortTasks,
  type TaskSortKey,
} from '../../utils/taskFilters';
import { cx } from '../../utils/cx';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { isTransitionAllowed } from '../board/boardModel';
import { PickerMenu } from '../shared/PickerMenu';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import { ResolutionModal, RESOLUTIONS } from '../shared/ResolutionModal';
import { useWorkBlockers } from '../../hooks/useWorkBlockers';
import { BlockedDoneDialog } from '../shared/BlockedDoneDialog';

import { ListBulkBar } from './ListBulkBar';
import { ListRow } from './ListRow';
import { groupTasks, LIST_GROUP_OPTIONS, type ListGroupBy } from './listModel';
import styles from './List.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';

const SORT_OPTIONS: Array<{ id: TaskSortKey; label: string }> = [
  { id: 'manual', label: 'Manual' },
  { id: 'priority', label: 'Priority' },
  { id: 'due', label: 'Due date' },
  { id: 'updated', label: 'Recently updated' },
  { id: 'key', label: 'Key' },
];

const GROUP_KEY = 'work.list.groupBy';
const SORT_KEY = 'work.list.sort';

/** Most tasks the server accepts in one bulk request */
const BULK_LIMIT = 200;

const chunk = <T,>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, i * size + size),
  );

export const ListView = () => {
  const { projectId, filters, openTask, openCreate } = useWorkProjectContext();
  const {
    board,
    statuses,
    statusById,
    memberById,
    taskById,
    topLevelTasks,
    epics,
    doneStatusIds,
    subItemProgress,
    sprintsEnabled,
    isLoading,
    isError,
    refetch,
  } = useWorkBoard(projectId);
  const { data: sprints = [] } = useWorkSprints(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const { changeStatus, updateTask, resolutionPrompt, blockedPrompt } = useTaskStatusChange(
    projectId,
    statusById,
  );
  const blockersByTask = useWorkBlockers(projectId);
  const bulkUpdate = useBulkUpdateWorkTasks(projectId);
  const bulkDelete = useBulkDeleteWorkTasks(projectId);

  const [storedGroupBy, setGroupBy] = useState<ListGroupBy>(
    () => (localStorage.getItem(GROUP_KEY) as ListGroupBy) || 'status',
  );
  // Simple projects have no sprints to group by
  const groupBy: ListGroupBy =
    !sprintsEnabled && storedGroupBy === 'sprint' ? 'status' : storedGroupBy;
  const groupOptions = LIST_GROUP_OPTIONS.filter((o) => sprintsEnabled || o.id !== 'sprint');
  const [sortKey, setSortKey] = useState<TaskSortKey>(
    () => (localStorage.getItem(SORT_KEY) as TaskSortKey) || 'manual',
  );
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  const members = useMemo(() => board?.teamMembers ?? [], [board?.teamMembers]);

  const visibleTasks = useMemo(
    () =>
      sortTasks(
        topLevelTasks.filter((t) => !t.is_triage && matchesFilters(t, filters, doneStatusIds)),
        sortKey,
      ),
    [topLevelTasks, filters, doneStatusIds, sortKey],
  );

  const groups = useMemo(
    () => groupTasks(visibleTasks, groupBy, { statuses, members, epics, sprints }),
    [visibleTasks, groupBy, statuses, members, epics, sprints],
  );

  const handleUpdate = useCallback(
    (taskId: string, payload: UpdateWorkTaskPayload) => updateTask.mutate({ taskId, payload }),
    [updateTask],
  );

  const toggleSelect = useCallback(
    (taskId: string) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(taskId)) next.delete(taskId);
        else next.add(taskId);
        return next;
      });
    },
    [setSelected],
  );

  function toggleGroup(groupId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function toggleGroupSelection(taskIds: string[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      const allSelected = taskIds.every((id) => next.has(id));
      taskIds.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });
  }

  /**
   * Applies a payload to each selected task. Tasks that need the same change
   * go in one request, so a typical bulk action is a single call.
   */
  async function runBulk(
    buildPayload: (taskId: string) => UpdateWorkTaskPayload | null,
    successLabel: string,
  ) {
    setIsBulkWorking(true);
    let done = 0;
    let skipped = 0;
    const groups = new Map<string, { payload: UpdateWorkTaskPayload; taskIds: string[] }>();
    for (const taskId of selected) {
      const payload = buildPayload(taskId);
      if (!payload) {
        skipped += 1;
        continue;
      }
      const key = JSON.stringify(payload);
      const group = groups.get(key) ?? { payload, taskIds: [] };
      group.taskIds.push(taskId);
      groups.set(key, group);
    }
    for (const { payload, taskIds: groupIds } of groups.values()) {
      for (const taskIds of chunk(groupIds, BULK_LIMIT)) {
        try {
          const result = await bulkUpdate.mutateAsync({ taskIds, payload });
          done += result.updated.length;
          skipped += result.failed.length;
        } catch {
          skipped += taskIds.length;
        }
      }
    }
    setIsBulkWorking(false);
    setSelected(new Set());
    showToast(
      `${successLabel} ${done} ${done === 1 ? 'task' : 'tasks'}${skipped ? ` · ${skipped} skipped` : ''}`,
      skipped ? 'warning' : 'success',
    );
  }

  function handleBulkStatus(statusId: string) {
    const target = statusById.get(statusId);
    void runBulk((taskId) => {
      const task = taskById.get(taskId);
      if (!task || !target || !isTransitionAllowed(statusById.get(task.status_id), statusId)) {
        return null;
      }
      return {
        status_id: statusId,
        ...(target.require_resolution && !task.resolution ? { resolution: RESOLUTIONS[0] } : {}),
      };
    }, 'Moved');
  }

  async function handleBulkDelete() {
    setIsBulkWorking(true);
    let deleted = 0;
    try {
      for (const taskIds of chunk([...selected], BULK_LIMIT)) {
        deleted += (await bulkDelete.mutateAsync(taskIds)).deleted;
      }
    } catch {
      // The hook already reported the error
    }
    if (deleted > 0) {
      showToast(`Deleted ${deleted} ${deleted === 1 ? 'task' : 'tasks'}`, 'success');
    }
    setIsBulkWorking(false);
    setSelected(new Set());
  }

  if (isLoading) return <WorkSkeleton rows={10} />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  const hasTasks = topLevelTasks.some((t) => !t.is_triage);

  return (
    <div className={styles.listView}>
      <div className={styles.toolbar}>
        <PickerMenu
          value={groupBy}
          options={groupOptions.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(v) => {
            setGroupBy(v as ListGroupBy);
            localStorage.setItem(GROUP_KEY, v);
          }}
          trigger={() => (
            <span className={styles.toolbarChip}>
              Group: <strong>{LIST_GROUP_OPTIONS.find((o) => o.id === groupBy)?.label}</strong>
              <ChevronDown size={14} aria-hidden />
            </span>
          )}
        />
        <PickerMenu
          value={sortKey}
          options={SORT_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
          onChange={(v) => {
            setSortKey(v as TaskSortKey);
            localStorage.setItem(SORT_KEY, v);
          }}
          trigger={() => (
            <span className={styles.toolbarChip}>
              Sort: <strong>{SORT_OPTIONS.find((o) => o.id === sortKey)?.label}</strong>
              <ChevronDown size={14} aria-hidden />
            </span>
          )}
        />
        <span className={styles.toolbarCount}>
          {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}
        </span>
      </div>

      {selected.size > 0 && (
        <ListBulkBar
          count={selected.size}
          statuses={statuses}
          members={members}
          sprints={sprints}
          showSprint={sprintsEnabled}
          canDelete={canDelete}
          isWorking={isBulkWorking}
          onStatus={handleBulkStatus}
          onAssignee={(assigneeId) =>
            void runBulk(() => ({ assignee_id: assigneeId }), 'Reassigned')
          }
          onPriority={(p) =>
            void runBulk(() => ({ priority: p as UpdateWorkTaskPayload['priority'] }), 'Updated')
          }
          onSprint={(sprintId) => void runBulk(() => ({ sprint_id: sprintId }), 'Moved')}
          onDelete={() => void handleBulkDelete()}
          onClear={() => setSelected(new Set())}
        />
      )}

      {!hasTasks ? (
        <WorkEmptyState
          icon={<Rows3 size={28} />}
          title="No tasks yet"
          description="Everything in this project shows up here as a sortable, groupable table."
          action={
            canCreate ? (
              <button type="button" className={styles.primaryLink} onClick={() => openCreate()}>
                Create the first task
              </button>
            ) : undefined
          }
        />
      ) : visibleTasks.length === 0 && countActiveFilters(filters) > 0 ? (
        <WorkEmptyState
          compact
          title="No tasks match these filters"
          description="Try clearing a filter."
        />
      ) : (
        <div className={styles.table} role="table" aria-label="Tasks">
          <div role="row" className={cx(styles.headerRow, !sprintsEnabled && styles.noPoints)}>
            <span role="columnheader" className={styles.cellCheck} />
            <span role="columnheader">Task</span>
            <span role="columnheader">Status</span>
            <span role="columnheader">Assignee</span>
            <span role="columnheader">Priority</span>
            <span role="columnheader">Due</span>
            {sprintsEnabled && (
              <span role="columnheader" className={styles.cellNumber}>
                Pts
              </span>
            )}
            <span role="columnheader">Updated</span>
          </div>

          {groups.map((group) => {
            if (
              groupBy !== 'none' &&
              groupBy !== 'status' &&
              groupBy !== 'priority' &&
              !group.tasks.length
            ) {
              return null;
            }
            const isCollapsed = collapsed.has(group.id);
            const ids = group.tasks.map((t) => t.id);
            const points = sprintsEnabled
              ? group.tasks.reduce((n, t) => n + (t.story_points ?? 0), 0)
              : 0;
            return (
              <div key={group.id} role="rowgroup" className={styles.group}>
                {groupBy !== 'none' && (
                  <div className={styles.groupHeader}>
                    <input
                      type="checkbox"
                      className={styles.groupCheck}
                      checked={ids.length > 0 && ids.every((id) => selected.has(id))}
                      disabled={!ids.length}
                      onChange={() => toggleGroupSelection(ids)}
                      aria-label={`Select all in ${group.title}`}
                    />
                    <button
                      type="button"
                      className={styles.groupToggle}
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={!isCollapsed}
                    >
                      {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                      {group.status && (
                        <span
                          className={styles.groupDot}
                          style={{ backgroundColor: group.status.color }}
                        />
                      )}
                      {group.member !== undefined && (
                        <MemberAvatar member={group.member} size="xs" />
                      )}
                      {group.priority && <PriorityIcon priority={group.priority} />}
                      {group.type && <TaskTypeIcon type={group.type} />}
                      <span className={styles.groupTitle}>{group.title}</span>
                      <span className={styles.groupCount}>{group.tasks.length}</span>
                      {points > 0 && <span className={styles.groupPoints}>{points} pts</span>}
                    </button>
                  </div>
                )}

                {!isCollapsed && (
                  <>
                    {group.tasks.map((task) => (
                      <ListRow
                        key={task.id}
                        task={task}
                        statuses={statuses}
                        status={statusById.get(task.status_id)}
                        assignee={task.assignee_id ? memberById.get(task.assignee_id) : undefined}
                        members={members}
                        epic={task.epic_id ? taskById.get(task.epic_id) : undefined}
                        isDone={doneStatusIds.has(task.status_id)}
                        subItems={subItemProgress.get(task.id)}
                        blockedBy={blockersByTask.get(task.id)}
                        selected={selected.has(task.id)}
                        canEdit={canEdit}
                        onToggleSelect={toggleSelect}
                        onOpen={openTask}
                        onStatusChange={changeStatus}
                        onUpdate={handleUpdate}
                        showPoints={sprintsEnabled}
                      />
                    ))}
                    {canCreate && (
                      <button
                        type="button"
                        className={cx(styles.addRow)}
                        onClick={() => openCreate(group.createDefaults)}
                      >
                        <Plus size={14} aria-hidden />
                        Add task
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ResolutionModal {...resolutionPrompt} />
      <BlockedDoneDialog {...blockedPrompt} />
    </div>
  );
};

export default ListView;
