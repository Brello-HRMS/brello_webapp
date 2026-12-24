import { useOutletContext } from 'react-router-dom';

import type { CreateWorkTaskPayload } from '../../api/workApi';
import type { WorkTaskFilters } from '../../utils/taskFilters';

export type WorkViewId =
  | 'board'
  | 'list'
  | 'backlog'
  | 'timeline'
  | 'workload'
  | 'triage'
  | 'docs'
  | 'reports'
  | 'settings';

/** Defaults a view can pre-fill when it opens the create-task modal */
export type CreateTaskDefaults = Partial<
  Pick<
    CreateWorkTaskPayload,
    | 'status_id'
    | 'sprint_id'
    | 'epic_id'
    | 'parent_task_id'
    | 'task_type'
    | 'priority'
    | 'assignee_id'
    | 'is_triage'
    | 'due_date'
    | 'start_date'
  >
>;

/** Everything a project view receives from WorkProjectLayout via <Outlet context> */
export interface WorkProjectOutletContext {
  projectId: string;
  /** Active filter-bar state (only meaningful on views that show the filter bar) */
  filters: WorkTaskFilters;
  /** Opens the task drawer (writes ?task=<id> into the URL) */
  openTask: (taskId: string) => void;
  /** Opens the create-task modal with optional pre-filled values */
  openCreate: (defaults?: CreateTaskDefaults) => void;
  /** Element at the end of the filter bar where a view may portal its own controls */
  toolbarSlot: HTMLElement | null;
}

export const useWorkProjectContext = () => useOutletContext<WorkProjectOutletContext>();

/** Views that render the shared filter bar under the tabs */
export const FILTERABLE_VIEWS: WorkViewId[] = ['board', 'list', 'backlog', 'timeline', 'workload'];
