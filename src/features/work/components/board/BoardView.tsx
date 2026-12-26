import { Fragment, useCallback, useMemo, useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Kanban, Rows3, SlidersHorizontal } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useCreateWorkTask } from '../../hooks/useWorkTaskMutations';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { useWorkPreferences } from '../../hooks/useWorkCustomization';
import { useTaskStatusChange } from '../../hooks/useTaskStatusChange';
import { matchesFilters, countActiveFilters } from '../../utils/taskFilters';
import { cx } from '../../utils/cx';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import { PickerMenu } from '../shared/PickerMenu';
import layoutStyles from '../layout/WorkLayout.module.scss';
import { ResolutionModal } from '../shared/ResolutionModal';
import { useWorkBlockers } from '../../hooks/useWorkBlockers';
import { useWorkLinks } from '../../hooks/useWorkTaskDetail';
import { BlockedDoneDialog } from '../shared/BlockedDoneDialog';

import { BoardCard, BoardCardContent, NO_ASSIGNEE } from './BoardCard';
import { CARD_FIELD_OPTIONS, useCardFields, type CardFieldId } from './cardFields';
import { BoardColumn } from './BoardColumn';
import {
  buildLanes,
  containerId,
  isContainerId,
  isTransitionAllowed,
  laneIdForTask,
  lanePatch,
  NO_LANE,
  parseContainerId,
  positionAt,
  type BoardGroupBy,
} from './boardModel';
import styles from './Board.module.scss';

import type { WorkTask } from '../../types/workTypes';

const GROUP_OPTIONS: Array<{ id: BoardGroupBy; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'epic', label: 'Epic' },
  { id: 'priority', label: 'Priority' },
];

const GROUP_STORAGE_KEY = 'work.board.groupBy';

export const BoardView = () => {
  const { projectId, filters, openTask, toolbarSlot } = useWorkProjectContext();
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
  const { canCreate, canEdit } = useWorkPermissions();
  const schema = useWorkSchema();
  const [cardShow, setCardShow] = useCardFields(projectId);
  const cardShowSet = useMemo(() => new Set(cardShow), [cardShow]);
  const createTask = useCreateWorkTask(projectId);
  const { changeStatus, updateTask, resolutionPrompt, blockedPrompt } = useTaskStatusChange(
    projectId,
    statusById,
  );
  const blockersByTask = useWorkBlockers(projectId);
  const { data: links } = useWorkLinks(projectId);
  const linkCounts = useMemo(() => {
    const counts = new Map<string, number>();
    links?.forEach((link) => {
      counts.set(link.source_task_id, (counts.get(link.source_task_id) ?? 0) + 1);
      counts.set(link.target_task_id, (counts.get(link.target_task_id) ?? 0) + 1);
    });
    return counts;
  }, [links]);

  const { prefs, update: updatePrefs } = useWorkPreferences(projectId);
  // Saved on the account; older layouts may still sit in this browser
  const savedGroup = prefs?.board_group ?? localStorage.getItem(GROUP_STORAGE_KEY);
  const storedGroupBy: BoardGroupBy = GROUP_OPTIONS.some((o) => o.id === savedGroup)
    ? (savedGroup as BoardGroupBy)
    : 'none';
  // Swimlanes are a Sprints-mode tool; simple boards are always one lane
  const groupBy: BoardGroupBy = sprintsEnabled ? storedGroupBy : 'none';
  const [collapsedLanes, setCollapsedLanes] = useState<Set<string>>(new Set());
  const [activeTask, setActiveTask] = useState<WorkTask | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const visibleTasks = useMemo(
    () => topLevelTasks.filter((t) => !t.is_triage && matchesFilters(t, filters, doneStatusIds)),
    [topLevelTasks, filters, doneStatusIds],
  );

  const lanes = useMemo(
    () => buildLanes(groupBy, visibleTasks, board?.teamMembers ?? [], epics, schema),
    [groupBy, visibleTasks, board?.teamMembers, epics, schema],
  );

  /** container id → tasks sorted by position */
  const containers = useMemo(() => {
    const map = new Map<string, WorkTask[]>();
    lanes.forEach((lane) => statuses.forEach((s) => map.set(containerId(lane.id, s.id), [])));
    visibleTasks.forEach((task) => {
      const key = containerId(laneIdForTask(task, groupBy), task.status_id);
      map.get(key)?.push(task);
    });
    map.forEach((list) => list.sort((a, b) => a.position - b.position));
    return map;
  }, [lanes, statuses, visibleTasks, groupBy]);

  const statusTotals = useMemo(() => {
    const totals = new Map<string, number>();
    visibleTasks.forEach((t) => totals.set(t.status_id, (totals.get(t.status_id) ?? 0) + 1));
    return totals;
  }, [visibleTasks]);

  const cardFields = useMemo(
    () => (board?.customFields ?? []).filter((f) => f.show_on_card),
    [board?.customFields],
  );

  const assigneeOptions = useMemo(
    () => [
      { value: NO_ASSIGNEE, label: 'Unassigned', icon: <MemberAvatar member={null} size="xs" /> },
      ...(board?.teamMembers ?? []).map((m) => ({
        value: m.id,
        label: m.name,
        icon: <MemberAvatar member={m} size="xs" />,
      })),
    ],
    [board?.teamMembers],
  );
  const { mutate: mutateTask } = updateTask;
  const handleAssign = useCallback(
    (taskId: string, assigneeId: string | null) =>
      mutateTask({ taskId, payload: { assignee_id: assigneeId } }),
    [mutateTask],
  );

  const groupLabel = GROUP_OPTIONS.find((o) => o.id === groupBy)?.label ?? '';

  function handleGroupBy(next: BoardGroupBy) {
    updatePrefs({ board_group: next });
    localStorage.removeItem(GROUP_STORAGE_KEY);
  }

  function toggleLane(laneId: string) {
    setCollapsedLanes((prev) => {
      const next = new Set(prev);
      if (next.has(laneId)) next.delete(laneId);
      else next.add(laneId);
      return next;
    });
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveTask(taskById.get(String(event.active.id)) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const task = activeTask;
    setActiveTask(null);
    const { over } = event;
    if (!task || !over) return;

    const overId = String(over.id);
    const targetContainer = isContainerId(overId)
      ? overId
      : (over.data.current?.containerId as string | undefined);
    if (!targetContainer) return;

    const { laneId, statusId } = parseContainerId(targetContainer);
    const targetList = (containers.get(targetContainer) ?? []).filter((t) => t.id !== task.id);
    const overIndex = isContainerId(overId)
      ? targetList.length
      : Math.max(
          0,
          targetList.findIndex((t) => t.id === overId),
        );
    const sourceContainer = containerId(laneIdForTask(task, groupBy), task.status_id);

    // Dropping below the hovered card when moving down within the same column
    let insertAt = overIndex;
    if (sourceContainer === targetContainer && !isContainerId(overId)) {
      const original = containers.get(sourceContainer) ?? [];
      if (
        original.findIndex((t) => t.id === task.id) < original.findIndex((t) => t.id === overId)
      ) {
        insertAt = overIndex + 1;
      }
    }

    const position = positionAt(targetList, insertAt);
    const laneChanged = laneId !== laneIdForTask(task, groupBy);
    const extra = { position, ...(laneChanged ? lanePatch(groupBy, laneId) : {}) };

    if (statusId !== task.status_id) {
      changeStatus(task, statusId, extra);
    } else if (laneChanged || position !== task.position) {
      updateTask.mutate({ taskId: task.id, payload: extra });
    }
  }

  const handleQuickAdd = useCallback(
    async (laneId: string, statusId: string, title: string) => {
      const { assignee_id, epic_id, priority } = lanePatch(groupBy, laneId);
      await createTask.mutateAsync({ title, status_id: statusId, assignee_id, epic_id, priority });
    },
    [createTask, groupBy],
  );

  if (isLoading) return <WorkSkeleton variant="board" />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  const nothingYet = topLevelTasks.filter((t) => !t.is_triage).length === 0;
  const filteredOut = !nothingYet && visibleTasks.length === 0 && countActiveFilters(filters) > 0;
  const blockedStatusIds = activeTask
    ? new Set(
        statuses
          .filter((s) => !isTransitionAllowed(statusById.get(activeTask.status_id), s.id))
          .map((s) => s.id),
      )
    : new Set<string>();

  return (
    <div className={styles.boardView}>
      {toolbarSlot &&
        createPortal(
          <>
            {sprintsEnabled && (
              <PickerMenu
                align="right"
                value={groupBy}
                options={GROUP_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                onChange={(v) => handleGroupBy(v as BoardGroupBy)}
                ariaLabel="Group board by"
                trigger={() => (
                  <span
                    className={cx(
                      layoutStyles.filterChip,
                      groupBy !== 'none' && layoutStyles.filterChipActive,
                    )}
                  >
                    <Rows3 size={14} aria-hidden />
                    {groupBy === 'none' ? 'Group' : `Group: ${groupLabel}`}
                  </span>
                )}
              />
            )}
            <PickerMenu
              multiple
              align="right"
              value={cardShow}
              options={CARD_FIELD_OPTIONS.filter((o) => !o.sprintsOnly || sprintsEnabled).map(
                (o) => ({ value: o.id, label: o.label }),
              )}
              onChange={(v) => setCardShow(v as CardFieldId[])}
              ariaLabel="Choose what cards show"
              trigger={() => (
                <span className={layoutStyles.filterChip}>
                  <SlidersHorizontal size={14} aria-hidden />
                  Card fields
                </span>
              )}
            />
          </>,
          toolbarSlot,
        )}

      {nothingYet && (
        <WorkEmptyState
          compact
          icon={<Kanban size={28} />}
          title="This board is empty"
          description="Create your first task with the Create button, or press C anywhere in the project."
        />
      )}
      {filteredOut && (
        <WorkEmptyState
          compact
          title="No tasks match these filters"
          description="Try removing a filter or clearing the search."
        />
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveTask(null)}
      >
        <div
          className={cx(styles.board, groupBy === 'none' && styles.boardTall)}
          style={{ gridTemplateColumns: `repeat(${statuses.length}, minmax(16rem, 1fr))` }}
        >
          {lanes.map((lane, laneIndex) => {
            const laneCount = statuses.reduce(
              (n, s) => n + (containers.get(containerId(lane.id, s.id))?.length ?? 0),
              0,
            );
            const collapsed = collapsedLanes.has(lane.id);
            return (
              <Fragment key={lane.id}>
                {groupBy !== 'none' && (
                  <button
                    type="button"
                    className={styles.laneHeader}
                    style={{ gridColumn: `1 / span ${statuses.length}` }}
                    onClick={() => toggleLane(lane.id)}
                    aria-expanded={!collapsed}
                  >
                    {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                    {lane.kind === 'assignee' && (
                      <MemberAvatar member={lane.id === NO_LANE ? null : lane.member} size="sm" />
                    )}
                    {lane.kind === 'epic' && lane.epic && <TaskTypeIcon type="EPIC" />}
                    {lane.kind === 'priority' && lane.priority && (
                      <PriorityIcon priority={lane.priority} />
                    )}
                    <span className={styles.laneTitle}>{lane.title}</span>
                    <span className={styles.laneCount}>{laneCount}</span>
                  </button>
                )}
                {!collapsed &&
                  statuses.map((status) => {
                    const id = containerId(lane.id, status.id);
                    return (
                      <BoardColumn
                        key={id}
                        id={id}
                        status={status}
                        tasks={containers.get(id) ?? []}
                        showHeader={laneIndex === 0}
                        statusTotal={statusTotals.get(status.id) ?? 0}
                        isBlockedTarget={blockedStatusIds.has(status.id)}
                        canCreate={canCreate}
                        onQuickAdd={(title) => handleQuickAdd(lane.id, status.id, title)}
                        renderCard={(task) => (
                          <BoardCard
                            key={task.id}
                            task={task}
                            containerId={id}
                            linkCount={linkCounts.get(task.id) ?? 0}
                            assignee={
                              task.assignee_id ? memberById.get(task.assignee_id) : undefined
                            }
                            epic={task.epic_id ? taskById.get(task.epic_id) : undefined}
                            isDone={doneStatusIds.has(task.status_id)}
                            subItems={subItemProgress.get(task.id)}
                            cardFields={cardFields}
                            show={cardShowSet}
                            blockedBy={blockersByTask.get(task.id)}
                            draggable={canEdit}
                            onOpen={openTask}
                            assigneeOptions={assigneeOptions}
                            onAssign={canEdit ? handleAssign : undefined}
                          />
                        )}
                      />
                    );
                  })}
              </Fragment>
            );
          })}
        </div>

        <DragOverlay dropAnimation={{ duration: 160, easing: 'ease-out' }}>
          {activeTask && (
            <article className={cx(styles.card, styles.cardOverlay)}>
              <BoardCardContent
                task={activeTask}
                linkCount={linkCounts.get(activeTask.id) ?? 0}
                assignee={
                  activeTask.assignee_id ? memberById.get(activeTask.assignee_id) : undefined
                }
                epic={activeTask.epic_id ? taskById.get(activeTask.epic_id) : undefined}
                isDone={doneStatusIds.has(activeTask.status_id)}
                subItems={subItemProgress.get(activeTask.id)}
                cardFields={cardFields}
                show={cardShowSet}
                blockedBy={blockersByTask.get(activeTask.id)}
              />
            </article>
          )}
        </DragOverlay>
      </DndContext>

      <ResolutionModal {...resolutionPrompt} />
      <BlockedDoneDialog {...blockedPrompt} />
    </div>
  );
};

export default BoardView;
