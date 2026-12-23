import type { WorkSprint, WorkTask } from '../../types/workTypes';

/** Section id used for tasks without a sprint */
export const BACKLOG_SECTION = 'backlog';

/** Droppable ids are prefixed so they never collide with task ids */
export const SECTION_PREFIX = 'section:';
export const toSectionDropId = (sectionId: string) => `${SECTION_PREFIX}${sectionId}`;

export const sectionIdOfTask = (task: WorkTask): string => task.sprint_id ?? BACKLOG_SECTION;

export const sprintIdOfSection = (sectionId: string): string | null =>
  sectionId === BACKLOG_SECTION ? null : sectionId;

export interface SprintTotals {
  count: number;
  points: number;
  donePoints: number;
  doneCount: number;
}

export const computeTotals = (tasks: WorkTask[], doneStatusIds: Set<string>): SprintTotals =>
  tasks.reduce<SprintTotals>(
    (acc, t) => {
      const pts = t.story_points ?? 0;
      const done = doneStatusIds.has(t.status_id);
      return {
        count: acc.count + 1,
        points: acc.points + pts,
        donePoints: acc.donePoints + (done ? pts : 0),
        doneCount: acc.doneCount + (done ? 1 : 0),
      };
    },
    { count: 0, points: 0, donePoints: 0, doneCount: 0 },
  );

/**
 * Position for an item dropped at `index` within `siblings` (already sorted,
 * excluding the moved item): midpoint of its neighbours.
 */
export const positionAt = (siblings: WorkTask[], index: number): number => {
  const before = siblings[index - 1];
  const after = siblings[index];
  if (!before && !after) return 1000;
  if (!before) return after.position - 1000;
  if (!after) return before.position + 1000;
  return (before.position + after.position) / 2;
};

/** Sprints ordered for the planning screen: active, planned (oldest first), completed (newest first) */
export const orderSprints = (sprints: WorkSprint[]) => {
  const byCreated = [...sprints].sort((a, b) =>
    (a.created_at ?? '').localeCompare(b.created_at ?? ''),
  );
  return {
    active: byCreated.filter((s) => s.sprint_status === 'ACTIVE'),
    planned: byCreated.filter((s) => s.sprint_status === 'PLANNED'),
    completed: byCreated.filter((s) => s.sprint_status === 'COMPLETED').reverse(),
  };
};
