import { useCallback, useMemo, useRef, useState, type PointerEvent } from 'react';
import { ChevronDown, ChevronRight, Plus, Rows3 } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkSprints } from '../../hooks/useWorkProjectResources';
import { useBulkDeleteWorkTasks, useBulkUpdateWorkTasks } from '../../hooks/useWorkTaskMutations';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { useWorkPreferences } from '../../hooks/useWorkCustomization';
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
import { ListColumnsMenu } from './ListColumnsMenu';
import { ListRow } from './ListRow';
import {
  availableColumns,
  gridTemplate,
  resizeColumn,
  resolveColumns,
  serializeColumns,
  tableMinWidth,
  type ListColumn,
} from './listColumns';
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
  const schema = useWorkSchema();
  const bulkUpdate = useBulkUpdateWorkTasks(projectId);
  const bulkDelete = useBulkDeleteWorkTasks(projectId);

  const { prefs, update: updatePrefs } = useWorkPreferences(projectId);
  // Saved on the account; older layouts may still sit in this browser
  const savedGroup = prefs?.list_group ?? localStorage.getItem(GROUP_KEY);
  const storedGroupBy: ListGroupBy = LIST_GROUP_OPTIONS.some((o) => o.id === savedGroup)
    ? (savedGroup as ListGroupBy)
    : 'status';
  // Simple projects have no sprints to group by
  const groupBy: ListGroupBy =
    !sprintsEnabled && storedGroupBy === 'sprint' ? 'status' : storedGroupBy;
  const groupOptions = LIST_GROUP_OPTIONS.filter((o) => sprintsEnabled || o.id !== 'sprint');
  const savedSort = prefs?.list_sort ?? localStorage.getItem(SORT_KEY);
  const sortKey: TaskSortKey = SORT_OPTIONS.some((o) => o.id === savedSort)
    ? (savedSort as TaskSortKey)
    : 'manual';
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  const members = useMemo(() => board?.teamMembers ?? [], [board?.teamMembers]);
  const sprintNameById = useMemo(() => new Map(sprints.map((s) => [s.id, s.name])), [sprints]);

  // Columns: the person's saved choice, else the defaults
  const available = useMemo(
    () => availableColumns(board?.customFields ?? [], sprintsEnabled),
    [board?.customFields, sprintsEnabled],
  );
  const savedColumns = useMemo(
    () => resolveColumns(prefs?.list_columns, available),
    [prefs?.list_columns, available],
  );
  /** Widths while a header edge is being dragged */
  const [draftColumns, setDraftColumns] = useState<ListColumn[] | null>(null);
  const columns = draftColumns ?? savedColumns;
  const gridStyle = useMemo(
    () => ({ gridTemplateColumns: gridTemplate(columns), minWidth: tableMinWidth(columns) }),
    [columns],
  );
  const resizeRef = useRef<{ id: string; startX: number; startWidth: number } | null>(null);

  const saveColumns = useCallback(
    (next: ListColumn[]) => updatePrefs({ list_columns: serializeColumns(next) }),
    [updatePrefs],
  );

  function startResize(e: PointerEvent<HTMLElement>, column: ListColumn) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = { id: column.def.id, startX: e.clientX, startWidth: column.width };
    setDraftColumns(columns);
  }

  function moveResize(e: PointerEvent<HTMLElement>) {
    const drag = resizeRef.current;
    if (!drag) return;
    setDraftColumns((prev) =>
      resizeColumn(prev ?? columns, drag.id, drag.startWidth + e.clientX - drag.startX),
    );
  }

  function endResize() {
    if (!resizeRef.current) return;
    resizeRef.current = null;
    if (draftColumns) saveColumns(draftColumns);
    setDraftColumns(null);
  }

  const visibleTasks = useMemo(
    () =>
      sortTasks(
        topLevelTasks.filter((t) => !t.is_triage && matchesFilters(t, filters, doneStatusIds)),
        sortKey,
        (p) => schema.priorityMeta(p).rank,
      ),
    [topLevelTasks, filters, doneStatusIds, sortKey, schema],
  );

  const groups = useMemo(
    () => groupTasks(visibleTasks, groupBy, { statuses, members, epics, sprints, schema }),
    [visibleTasks, groupBy, statuses, members, epics, sprints, schema],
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
            updatePrefs({ list_group: v });
            localStorage.removeItem(GROUP_KEY);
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
            updatePrefs({ list_sort: v });
            localStorage.removeItem(SORT_KEY);
          }}
          trigger={() => (
            <span className={styles.toolbarChip}>
              Sort: <strong>{SORT_OPTIONS.find((o) => o.id === sortKey)?.label}</strong>
              <ChevronDown size={14} aria-hidden />
            </span>
          )}
        />
        <ListColumnsMenu
          columns={columns}
          available={available}
          onChange={saveColumns}
          onReset={() => updatePrefs({ list_columns: null })}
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
          <div role="row" className={styles.headerRow} style={gridStyle}>
            <span role="columnheader" className={styles.cellCheck} />
            <span role="columnheader">Task</span>
            {columns.map((c) => (
              <span
                key={c.def.id}
                role="columnheader"
                className={cx(styles.headerCell, c.def.numeric && styles.cellNumber)}
                title={c.def.label}
              >
                <span className={styles.headerLabel}>{c.def.label}</span>
                <span
                  className={styles.resizeHandle}
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={`Resize ${c.def.label}`}
                  onPointerDown={(e) => startResize(e, c)}
                  onPointerMove={moveResize}
                  onPointerUp={endResize}
                  onPointerCancel={endResize}
                  onDoubleClick={() =>
                    saveColumns(resizeColumn(columns, c.def.id, c.def.defaultWidth))
                  }
                />
              </span>
            ))}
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
                  <div className={styles.groupHeader} style={{ minWidth: gridStyle.minWidth }}>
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
                        columns={columns}
                        gridStyle={gridStyle}
                        memberById={memberById}
                        sprintName={task.sprint_id ? sprintNameById.get(task.sprint_id) : undefined}
                      />
                    ))}
                    {canCreate && (
                      <button
                        type="button"
                        className={cx(styles.addRow)}
                        style={{ minWidth: gridStyle.minWidth }}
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
