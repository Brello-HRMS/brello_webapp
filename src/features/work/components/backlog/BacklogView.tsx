import { useMemo, useState } from 'react';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Layers, Plus } from 'lucide-react';

import { Button } from '../../../../components/ui/Button/Button';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import {
  useDeleteWorkSprint,
  useStartWorkSprint,
  useWorkSprints,
} from '../../hooks/useWorkProjectResources';
import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { useCreateWorkTask, useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { countActiveFilters, matchesFilters, sortTasks } from '../../utils/taskFilters';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { BacklogRowContent, type BacklogRowData } from './BacklogRow';
import { BacklogSection } from './BacklogSection';
import {
  BACKLOG_SECTION,
  computeTotals,
  orderSprints,
  positionAt,
  SECTION_PREFIX,
  sectionIdOfTask,
  sprintIdOfSection,
} from './backlogUtils';
import { CompleteSprintModal } from './CompleteSprintModal';
import { CreateSprintModal } from './CreateSprintModal';
import styles from './Backlog.module.scss';

import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type { WorkSprint, WorkTask } from '../../types/workTypes';

export const BacklogView = () => {
  const { projectId, filters, openTask, openCreate } = useWorkProjectContext();
  const {
    board,
    statusById,
    memberById,
    taskById,
    topLevelTasks,
    doneStatusIds,
    isLoading,
    isError,
    refetch,
  } = useWorkBoard(projectId);
  const sprintsQuery = useWorkSprints(projectId);
  const updateTask = useUpdateWorkTask(projectId);
  const createTask = useCreateWorkTask(projectId);
  const startSprint = useStartWorkSprint(projectId);
  const deleteSprint = useDeleteWorkSprint(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [expandedCompleted, setExpandedCompleted] = useState<Set<string>>(new Set());
  const [showCreateSprint, setShowCreateSprint] = useState(false);
  const [completing, setCompleting] = useState<WorkSprint | null>(null);
  const [editingSprint, setEditingSprint] = useState<WorkSprint | null>(null);
  const [deletingSprint, setDeletingSprint] = useState<WorkSprint | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overSection, setOverSection] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const sprints = useMemo(() => sprintsQuery.data ?? [], [sprintsQuery.data]);
  const { active, planned, completed } = useMemo(() => orderSprints(sprints), [sprints]);
  const isFiltered = countActiveFilters(filters) > 0;

  // Planning works on top-level, non-intake items
  const planningTasks = useMemo(() => topLevelTasks.filter((t) => !t.is_triage), [topLevelTasks]);

  /** Every task per section, sorted by manual position (unfiltered) */
  const tasksBySection = useMemo(() => {
    const map = new Map<string, WorkTask[]>();
    planningTasks.forEach((t) => {
      const key = sectionIdOfTask(t);
      map.set(key, [...(map.get(key) ?? []), t]);
    });
    map.forEach((list, key) => map.set(key, sortTasks(list, 'manual')));
    return map;
  }, [planningTasks]);

  const toRow = (task: WorkTask): BacklogRowData => ({
    task,
    status: statusById.get(task.status_id),
    assignee: task.assignee_id ? memberById.get(task.assignee_id) : undefined,
    epicTitle: task.epic_id ? taskById.get(task.epic_id)?.title : undefined,
    isDone: doneStatusIds.has(task.status_id),
  });

  const rowsFor = (sectionId: string) =>
    (tasksBySection.get(sectionId) ?? [])
      .filter((t) => matchesFilters(t, filters, doneStatusIds))
      .map(toRow);

  const totalsFor = (sectionId: string) =>
    computeTotals(tasksBySection.get(sectionId) ?? [], doneStatusIds);

  const moveOptions = useMemo(
    () => [
      ...active.map((s) => ({ value: s.id, label: s.name, hint: 'Active sprint' })),
      ...planned.map((s) => ({ value: s.id, label: s.name, hint: 'Planned sprint' })),
      { value: BACKLOG_SECTION, label: 'Backlog' },
    ],
    [active, planned],
  );

  function toggleCollapsed(sectionId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  }

  function moveTask(taskId: string, targetSection: string, index?: number) {
    const task = taskById.get(taskId);
    if (!task) return;
    const siblings = (tasksBySection.get(targetSection) ?? []).filter((t) => t.id !== taskId);
    const position = positionAt(siblings, index ?? siblings.length);
    const payload: UpdateWorkTaskPayload = { position };
    if (sectionIdOfTask(task) !== targetSection) {
      payload.sprint_id = sprintIdOfSection(targetSection);
    } else if (position === task.position) {
      return;
    }
    updateTask.mutate({ taskId, payload });
  }

  /** Resolves a droppable/sortable id to the section it belongs to */
  function sectionOf(id: string): string | null {
    if (id.startsWith(SECTION_PREFIX)) return id.slice(SECTION_PREFIX.length);
    const task = taskById.get(id);
    return task ? sectionIdOfTask(task) : null;
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    setOverSection(event.over ? sectionOf(String(event.over.id)) : null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    setOverSection(null);
    const { active: dragged, over } = event;
    if (!over) return;
    const taskId = String(dragged.id);
    const overId = String(over.id);
    const targetSection = sectionOf(overId);
    const task = taskById.get(taskId);
    if (!targetSection || !task) return;

    if (overId.startsWith(SECTION_PREFIX)) {
      // Dropped on the section body: append
      if (sectionIdOfTask(task) !== targetSection) moveTask(taskId, targetSection);
      return;
    }
    if (overId === taskId) return;

    const full = tasksBySection.get(targetSection) ?? [];
    const overIndex = full.findIndex((t) => t.id === overId);
    // Same section mirrors arrayMove: with the dragged item removed, inserting at
    // the target's original index lands after it when moving down, before it when
    // moving up. Across sections the item takes the target's slot.
    moveTask(taskId, targetSection, overIndex);
  }

  if (isLoading || sprintsQuery.isLoading) return <WorkSkeleton rows={8} />;
  if (isError || sprintsQuery.isError) {
    return (
      <WorkErrorState
        onRetry={() => {
          void refetch();
          void sprintsQuery.refetch();
        }}
      />
    );
  }

  const keyPrefix = board?.project.key_prefix ?? 'Sprint';
  const defaultSprintName = `${keyPrefix} Sprint ${sprints.length + 1}`;
  const activeTask = activeId ? taskById.get(activeId) : undefined;
  const hasActiveSprint = active.length > 0;

  if (planningTasks.length === 0 && sprints.length === 0) {
    return (
      <>
        <WorkEmptyState
          icon={<Layers size={32} />}
          title="Plan your first sprint"
          description="Create tasks in the backlog, then group them into time-boxed sprints to plan and track delivery."
          action={
            canCreate ? (
              <div className={styles.emptyActions}>
                <Button variant="outline" onClick={() => openCreate({ sprint_id: null })}>
                  Create task
                </Button>
                <Button onClick={() => setShowCreateSprint(true)}>Create sprint</Button>
              </div>
            ) : undefined
          }
        />
        <CreateSprintModal
          projectId={projectId}
          isOpen={showCreateSprint}
          defaultName={defaultSprintName}
          onClose={() => setShowCreateSprint(false)}
        />
      </>
    );
  }

  const renderSprint = (sprint: WorkSprint) => (
    <BacklogSection
      key={sprint.id}
      sectionId={sprint.id}
      sprint={sprint}
      rows={rowsFor(sprint.id)}
      totals={totalsFor(sprint.id)}
      isFiltered={isFiltered}
      collapsed={collapsed.has(sprint.id)}
      onToggleCollapsed={() => toggleCollapsed(sprint.id)}
      isDropTarget={!!activeId && overSection === sprint.id}
      canEdit={canEdit}
      canCreate={canCreate}
      startBlockedReason={
        hasActiveSprint ? 'Complete the active sprint before starting another.' : undefined
      }
      moveOptions={moveOptions}
      onMoveTask={(taskId, target) => moveTask(taskId, target)}
      onOpenTask={openTask}
      onQuickCreate={(title) => createTask.mutateAsync({ title, sprint_id: sprint.id })}
      onCreateTask={() => openCreate({ sprint_id: sprint.id })}
      onStartSprint={() => startSprint.mutate(sprint.id)}
      onCompleteSprint={() => setCompleting(sprint)}
      onEditSprint={canEdit ? () => setEditingSprint(sprint) : undefined}
      onDeleteSprint={canDelete ? () => setDeletingSprint(sprint) : undefined}
      isStarting={startSprint.isPending && startSprint.variables === sprint.id}
    />
  );

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        <p className={styles.toolbarHint}>
          Drag tasks between sprints and the backlog, or use the move menu on each row.
        </p>
        {canCreate && (
          <Button variant="outline" size="sm" onClick={() => setShowCreateSprint(true)}>
            <Plus size={14} aria-hidden className={styles.buttonIcon} />
            Create sprint
          </Button>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setOverSection(null);
        }}
      >
        <div className={styles.sections}>
          {active.map(renderSprint)}
          {planned.map(renderSprint)}

          <BacklogSection
            sectionId={BACKLOG_SECTION}
            sprint={null}
            rows={rowsFor(BACKLOG_SECTION)}
            totals={totalsFor(BACKLOG_SECTION)}
            isFiltered={isFiltered}
            collapsed={collapsed.has(BACKLOG_SECTION)}
            onToggleCollapsed={() => toggleCollapsed(BACKLOG_SECTION)}
            isDropTarget={!!activeId && overSection === BACKLOG_SECTION}
            canEdit={canEdit}
            canCreate={canCreate}
            moveOptions={moveOptions}
            onMoveTask={(taskId, target) => moveTask(taskId, target)}
            onOpenTask={openTask}
            onQuickCreate={(title) => createTask.mutateAsync({ title, sprint_id: null })}
            onCreateTask={() => openCreate({ sprint_id: null })}
          />
        </div>

        {completed.length > 0 && (
          <div className={styles.completedBlock}>
            <h3 className={styles.completedHeading}>Completed sprints</h3>
            {completed.map((sprint) => (
              <BacklogSection
                key={sprint.id}
                sectionId={sprint.id}
                sprint={sprint}
                rows={rowsFor(sprint.id)}
                totals={totalsFor(sprint.id)}
                isFiltered={isFiltered}
                collapsed={!expandedCompleted.has(sprint.id)}
                onToggleCollapsed={() =>
                  setExpandedCompleted((prev) => {
                    const next = new Set(prev);
                    if (next.has(sprint.id)) next.delete(sprint.id);
                    else next.add(sprint.id);
                    return next;
                  })
                }
                isDropTarget={false}
                readOnly
                canEdit={false}
                canCreate={false}
                moveOptions={[]}
                onMoveTask={() => undefined}
                onOpenTask={openTask}
                onQuickCreate={() => Promise.resolve()}
                onCreateTask={() => undefined}
              />
            ))}
          </div>
        )}

        <DragOverlay>
          {activeTask ? <BacklogRowContent {...toRow(activeTask)} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      <CreateSprintModal
        projectId={projectId}
        isOpen={showCreateSprint}
        defaultName={defaultSprintName}
        onClose={() => setShowCreateSprint(false)}
      />
      <CreateSprintModal
        projectId={projectId}
        isOpen={!!editingSprint}
        sprint={editingSprint}
        defaultName={editingSprint?.name ?? ''}
        onClose={() => setEditingSprint(null)}
      />
      <WarningModal
        isOpen={!!deletingSprint}
        onClose={() => setDeletingSprint(null)}
        title={`Delete ${deletingSprint?.name ?? 'sprint'}?`}
        description={
          deletingSprint && totalsFor(deletingSprint.id).count > 0
            ? `Its ${totalsFor(deletingSprint.id).count} ${totalsFor(deletingSprint.id).count === 1 ? 'task moves' : 'tasks move'} back to the backlog. The tasks themselves are not deleted.`
            : 'The sprint is empty, so no tasks are affected.'
        }
        actionLabel="Delete sprint"
        actionVariant="danger"
        onAction={() => {
          if (deletingSprint) deleteSprint.mutate(deletingSprint.id);
          setDeletingSprint(null);
        }}
      />
      <CompleteSprintModal
        projectId={projectId}
        sprint={completing}
        totals={completing ? totalsFor(completing.id) : null}
        onClose={() => setCompleting(null)}
      />
    </div>
  );
};

export default BacklogView;
