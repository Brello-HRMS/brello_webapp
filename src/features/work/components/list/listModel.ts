import type { WorkSchema } from '../../utils/workSchema';
import type { CreateTaskDefaults } from '../layout/workOutletContext';
import type {
  WorkSprint,
  WorkTask,
  WorkTaskPriority,
  WorkTaskType,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

export type ListGroupBy = 'status' | 'assignee' | 'priority' | 'type' | 'epic' | 'sprint' | 'none';

export const LIST_GROUP_OPTIONS: Array<{ id: ListGroupBy; label: string }> = [
  { id: 'status', label: 'Status' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'priority', label: 'Priority' },
  { id: 'type', label: 'Type' },
  { id: 'epic', label: 'Epic' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'none', label: 'No grouping' },
];

export interface ListGroup {
  id: string;
  title: string;
  color?: string;
  tasks: WorkTask[];
  /** Values to pre-fill when creating a task inside this group */
  createDefaults: CreateTaskDefaults;
  status?: WorkWorkflowStatus;
  member?: WorkTeamMember | null;
  priority?: WorkTaskPriority;
  type?: WorkTaskType;
}

const NONE = '__none__';

interface GroupContext {
  statuses: WorkWorkflowStatus[];
  members: WorkTeamMember[];
  epics: WorkTask[];
  sprints: WorkSprint[];
  schema: Pick<WorkSchema, 'priorityOrder' | 'priorityMeta' | 'types' | 'typeMeta'>;
}

/** Buckets tasks into ordered groups; empty groups are kept for status/priority so quick-add works */
export const groupTasks = (
  tasks: WorkTask[],
  groupBy: ListGroupBy,
  ctx: GroupContext,
): ListGroup[] => {
  const bucket = (keyOf: (t: WorkTask) => string) => {
    const map = new Map<string, WorkTask[]>();
    tasks.forEach((t) => {
      const k = keyOf(t);
      map.set(k, [...(map.get(k) ?? []), t]);
    });
    return map;
  };

  switch (groupBy) {
    case 'status': {
      const map = bucket((t) => t.status_id);
      return ctx.statuses.map((s) => ({
        id: s.id,
        title: s.name,
        color: s.color,
        status: s,
        tasks: map.get(s.id) ?? [],
        createDefaults: { status_id: s.id },
      }));
    }
    case 'priority': {
      const map = bucket((t) => t.priority);
      return ctx.schema.priorityOrder.map((p) => ({
        id: p,
        title: ctx.schema.priorityMeta(p).label,
        priority: p,
        tasks: map.get(p) ?? [],
        createDefaults: { priority: p },
      }));
    }
    case 'type': {
      const map = bucket((t) => t.task_type);
      // Project order first, then any value whose type was removed
      const keys = [
        ...ctx.schema.types.map((t) => t.key),
        ...[...map.keys()].filter((k) => !ctx.schema.types.some((t) => t.key === k)),
      ];
      return keys
        .filter((type) => map.has(type))
        .map((type) => ({
          id: type,
          title: ctx.schema.typeMeta(type).label,
          type,
          tasks: map.get(type) ?? [],
          createDefaults: type === 'SUB_ITEM' ? {} : { task_type: type },
        }));
    }
    case 'assignee': {
      const map = bucket((t) => t.assignee_id ?? NONE);
      const groups: ListGroup[] = ctx.members
        .filter((m) => map.has(m.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((m) => ({
          id: m.id,
          title: m.name,
          member: m,
          tasks: map.get(m.id) ?? [],
          createDefaults: { assignee_id: m.id },
        }));
      groups.push({
        id: NONE,
        title: 'Unassigned',
        member: null,
        tasks: map.get(NONE) ?? [],
        createDefaults: { assignee_id: null },
      });
      return groups;
    }
    case 'epic': {
      const map = bucket((t) => t.epic_id ?? NONE);
      const groups: ListGroup[] = ctx.epics
        .filter((e) => map.has(e.id))
        .map((e) => ({
          id: e.id,
          title: `${e.task_key} · ${e.title}`,
          color: '#7c3aed',
          tasks: map.get(e.id) ?? [],
          createDefaults: { epic_id: e.id },
        }));
      groups.push({ id: NONE, title: 'No epic', tasks: map.get(NONE) ?? [], createDefaults: {} });
      return groups;
    }
    case 'sprint': {
      const map = bucket((t) => t.sprint_id ?? NONE);
      const order = { ACTIVE: 0, PLANNED: 1, COMPLETED: 2 } as const;
      const groups: ListGroup[] = [...ctx.sprints]
        .sort((a, b) => order[a.sprint_status] - order[b.sprint_status])
        .filter((s) => map.has(s.id) || s.sprint_status !== 'COMPLETED')
        .map((s) => ({
          id: s.id,
          title: `${s.name}${s.sprint_status === 'ACTIVE' ? ' (active)' : ''}`,
          tasks: map.get(s.id) ?? [],
          createDefaults: { sprint_id: s.id },
        }));
      groups.push({
        id: NONE,
        title: 'Backlog',
        tasks: map.get(NONE) ?? [],
        createDefaults: { sprint_id: null },
      });
      return groups;
    }
    case 'none':
    default:
      return [{ id: 'all', title: 'All work', tasks, createDefaults: {} }];
  }
};
