import type { WorkSchema } from '../../utils/workSchema';
import type { UpdateWorkTaskPayload } from '../../api/workApi';
import type {
  WorkTask,
  WorkTaskPriority,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

export type BoardGroupBy = 'none' | 'assignee' | 'epic' | 'priority';

export const NO_LANE = '__none__';
const SEP = '::';

export interface BoardLane {
  id: string;
  title: string;
  /** Extra info for rendering the lane header */
  kind: BoardGroupBy;
  member?: WorkTeamMember;
  epic?: WorkTask;
  priority?: WorkTaskPriority;
}

export const containerId = (laneId: string, statusId: string) => `${laneId}${SEP}${statusId}`;

export const parseContainerId = (id: string): { laneId: string; statusId: string } => {
  const [laneId, statusId] = id.split(SEP);
  return { laneId, statusId };
};

export const isContainerId = (id: string) => id.includes(SEP);

export const laneIdForTask = (task: WorkTask, groupBy: BoardGroupBy): string => {
  switch (groupBy) {
    case 'assignee':
      return task.assignee_id ?? NO_LANE;
    case 'epic':
      return task.epic_id ?? NO_LANE;
    case 'priority':
      return task.priority;
    case 'none':
    default:
      return NO_LANE;
  }
};

export const buildLanes = (
  groupBy: BoardGroupBy,
  tasks: WorkTask[],
  members: WorkTeamMember[],
  epics: WorkTask[],
  schema: Pick<WorkSchema, 'priorityOrder' | 'priorityMeta'>,
): BoardLane[] => {
  if (groupBy === 'none') return [{ id: NO_LANE, title: '', kind: 'none' }];

  if (groupBy === 'priority') {
    return schema.priorityOrder.map((p) => ({
      id: p,
      title: schema.priorityMeta(p).label,
      kind: 'priority',
      priority: p,
    }));
  }

  const used = new Set(tasks.map((t) => laneIdForTask(t, groupBy)));

  if (groupBy === 'assignee') {
    const lanes: BoardLane[] = members
      .filter((m) => used.has(m.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((m) => ({ id: m.id, title: m.name, kind: 'assignee', member: m }));
    lanes.push({ id: NO_LANE, title: 'Unassigned', kind: 'assignee' });
    return lanes;
  }

  const lanes: BoardLane[] = epics
    .filter((e) => used.has(e.id))
    .map((e) => ({ id: e.id, title: e.title, kind: 'epic', epic: e }));
  lanes.push({ id: NO_LANE, title: 'No epic', kind: 'epic' });
  return lanes;
};

/** The field change implied by dropping a card into another swimlane */
export const lanePatch = (groupBy: BoardGroupBy, laneId: string): UpdateWorkTaskPayload => {
  switch (groupBy) {
    case 'assignee':
      return { assignee_id: laneId === NO_LANE ? null : laneId };
    case 'epic':
      return { epic_id: laneId === NO_LANE ? null : laneId };
    case 'priority':
      return { priority: laneId as WorkTaskPriority };
    default:
      return {};
  }
};

/** Position that places an item at `index` of `list` (list excludes the moving item) */
export const positionAt = (list: WorkTask[], index: number): number => {
  const before = list[index - 1];
  const after = list[index];
  if (!before && !after) return 1000;
  if (!before) return after.position - 1000;
  if (!after) return before.position + 1000;
  return (before.position + after.position) / 2;
};

/** Whether the workflow allows moving from one status to another */
export const isTransitionAllowed = (
  from: WorkWorkflowStatus | undefined,
  toStatusId: string,
): boolean => {
  if (!from || from.id === toStatusId) return true;
  const allowed = from.allowed_next_status_ids;
  return !allowed || allowed.length === 0 || allowed.includes(toStatusId);
};
