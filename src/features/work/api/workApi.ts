import { apiClient } from '../../../lib/axios';

import type {
  WorkAutomationRule,
  WorkBoardResponse,
  WorkComment,
  WorkCustomField,
  WorkFieldType,
  WorkHealthStatus,
  WorkInsights,
  WorkLinkType,
  WorkProject,
  WorkProjectSummary,
  WorkRecurrenceFrequency,
  WorkSavedFilter,
  WorkSpacePage,
  WorkSprint,
  WorkStatusCategory,
  WorkTask,
  WorkTaskAttachment,
  WorkTaskDetailResponse,
  WorkTaskLink,
  WorkTaskTemplate,
  WorkTaskPriority,
  WorkTaskType,
  WorkClientProject,
  WorkTimeLog,
  WorkWorkflowStatus,
  WorkTypeDef,
  WorkPriorityDef,
  WorkTabSettings,
  WorkUserPrefs,
} from '../types/workTypes';

const BASE = '/work';

/** The axios interceptor returns `{ success, data, timestamp }`; peel off `data`. */
const unwrap = <T>(res: unknown): T => {
  const r = res as { data?: T };
  return (r?.data !== undefined ? r.data : res) as T;
};

// ─── Projects ────────────────────────────────────────────────────────────────

export const listWorkProjects = async (): Promise<WorkProjectSummary[]> =>
  unwrap(await apiClient.get(`${BASE}/projects`));

export interface CreateWorkProjectPayload {
  name: string;
  key_prefix?: string;
  description?: string;
  color?: string;
  sprints_enabled?: boolean;
}

export const createWorkProject = async (payload: CreateWorkProjectPayload): Promise<WorkProject> =>
  unwrap(await apiClient.post(`${BASE}/projects`, payload));

export interface UpdateWorkProjectPayload {
  name?: string;
  /** Renames every task key (WEB-12 → SITE-12); old keys keep opening */
  key_prefix?: string;
  description?: string;
  color?: string;
  health_status?: WorkHealthStatus;
  owner_id?: string;
  sprints_enabled?: boolean;
  /** Client project whose timesheet receives logged time; null unlinks */
  client_project_id?: string | null;
  /** Weekly limit per person in the workload view (points or tasks) */
  workload_capacity?: number;
}

export const updateWorkProject = async (
  projectId: string,
  payload: UpdateWorkProjectPayload,
): Promise<WorkProject> => unwrap(await apiClient.patch(`${BASE}/projects/${projectId}`, payload));

export const deleteWorkProject = async (projectId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/projects/${projectId}`));

export const getMyFocus = async (): Promise<WorkTask[]> =>
  unwrap(await apiClient.get(`${BASE}/my-focus`));

export const getWorkBoard = async (projectId: string): Promise<WorkBoardResponse> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/board`));

// ─── Workflow statuses ───────────────────────────────────────────────────────

export interface CreateWorkStatusPayload {
  name: string;
  category: WorkStatusCategory;
  color: string;
  wip_limit?: number | null;
}

export const createWorkStatus = async (
  projectId: string,
  payload: CreateWorkStatusPayload,
): Promise<WorkWorkflowStatus> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/statuses`, payload));

export type UpdateWorkStatusPayload = Partial<
  Pick<
    WorkWorkflowStatus,
    | 'name'
    | 'category'
    | 'color'
    | 'position'
    | 'wip_limit'
    | 'allowed_next_status_ids'
    | 'require_resolution'
  >
>;

export const updateWorkStatus = async (
  statusId: string,
  payload: UpdateWorkStatusPayload,
): Promise<WorkWorkflowStatus> =>
  unwrap(await apiClient.patch(`${BASE}/statuses/${statusId}`, payload));

export const deleteWorkStatus = async (statusId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/statuses/${statusId}`));

// ─── Custom fields ───────────────────────────────────────────────────────────

export interface CreateWorkFieldPayload {
  label: string;
  field_type: WorkFieldType;
  options?: Array<{ label: string; value: string; color?: string }>;
  is_required?: boolean;
  show_on_card?: boolean;
}

export const createWorkCustomField = async (
  projectId: string,
  payload: CreateWorkFieldPayload,
): Promise<WorkCustomField> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/fields`, payload));

export const deleteWorkCustomField = async (fieldId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/fields/${fieldId}`));

// ─── Tasks ───────────────────────────────────────────────────────────────────

export interface CreateWorkTaskPayload {
  title: string;
  description?: string;
  status_id?: string;
  parent_task_id?: string;
  sprint_id?: string | null;
  epic_id?: string | null;
  task_type?: WorkTaskType;
  priority?: WorkTaskPriority;
  assignee_id?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  story_points?: number | null;
  labels?: string[];
  is_triage?: boolean;
  custom_values?: Record<string, unknown>;
  /** Fills unset fields from this template and adds its sub-items */
  template_id?: string;
}

export const createWorkTask = async (
  projectId: string,
  payload: CreateWorkTaskPayload,
): Promise<WorkTask> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/tasks`, payload));

export interface WorkKeyCheck {
  key: string;
  valid: boolean;
  available: boolean;
  /** Name of the project that holds the key now or held it before a rename */
  used_by: string | null;
  suggestion: string | null;
}

/** Whether a project key is free; projectId leaves that project's own key out. */
export const checkWorkProjectKey = async (key: string, projectId?: string): Promise<WorkKeyCheck> =>
  unwrap(
    await apiClient.get(`${BASE}/project-keys/check`, {
      params: { key, ...(projectId ? { project_id: projectId } : {}) },
    }),
  );

/** Where a task key (e.g. WEB-12, or a key from before a rename) lives. */
export const findWorkTaskByKey = async (
  key: string,
): Promise<{ id: string; project_id: string; task_key: string }> =>
  unwrap(await apiClient.get(`${BASE}/tasks/by-key/${encodeURIComponent(key)}`));

export const getWorkTaskDetail = async (taskId: string): Promise<WorkTaskDetailResponse> =>
  unwrap(await apiClient.get(`${BASE}/tasks/${taskId}`));

export type UpdateWorkTaskPayload = Partial<
  Pick<
    WorkTask,
    | 'title'
    | 'description'
    | 'status_id'
    | 'task_type'
    | 'priority'
    | 'assignee_id'
    | 'start_date'
    | 'due_date'
    | 'sprint_id'
    | 'epic_id'
    | 'story_points'
    | 'resolution'
    | 'is_triage'
    | 'position'
    | 'is_flagged'
    | 'labels'
    | 'custom_values'
  >
> & {
  /** Set a repeat rule, or null to stop repeating (top-level tasks only) */
  recurrence?: WorkRecurrenceInput | null;
};

export interface WorkRecurrenceInput {
  frequency: WorkRecurrenceFrequency;
  interval?: number;
  weekdays?: number[];
  end_date?: string | null;
}

export const updateWorkTask = async (
  taskId: string,
  payload: UpdateWorkTaskPayload,
): Promise<WorkTask> => unwrap(await apiClient.patch(`${BASE}/tasks/${taskId}`, payload));

export const deleteWorkTask = async (taskId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/tasks/${taskId}`));

export interface WorkRestoreResult {
  restored: boolean;
  task: WorkTask;
  /** Sub-items that were deleted together with the task */
  sub_items: WorkTask[];
}

/** Undo for a delete (same permission as deleting) */
export const restoreWorkTask = async (
  projectId: string,
  taskId: string,
): Promise<WorkRestoreResult> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/tasks/${taskId}/restore`));

export interface WorkBulkUpdateResult {
  updated: WorkTask[];
  failed: Array<{ id: string; message: string }>;
}

/** One change applied to many tasks of a project, in a single request */
export const bulkUpdateWorkTasks = async (
  projectId: string,
  taskIds: string[],
  patch: UpdateWorkTaskPayload,
): Promise<WorkBulkUpdateResult> =>
  unwrap(
    await apiClient.post(`${BASE}/projects/${projectId}/tasks/bulk-update`, {
      task_ids: taskIds,
      patch,
    }),
  );

export const bulkDeleteWorkTasks = async (
  projectId: string,
  taskIds: string[],
): Promise<{ deleted: number }> =>
  unwrap(
    await apiClient.post(`${BASE}/projects/${projectId}/tasks/bulk-delete`, { task_ids: taskIds }),
  );

export const cloneWorkTask = async (taskId: string): Promise<WorkTask> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/clone`, {}));

export const addWorkComment = async (
  taskId: string,
  payload: { body: string; is_internal?: boolean },
): Promise<WorkComment> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/comments`, payload));

export const updateWorkComment = async (
  commentId: string,
  payload: { body: string; is_internal?: boolean },
): Promise<WorkComment> => unwrap(await apiClient.patch(`${BASE}/comments/${commentId}`, payload));

export const deleteWorkComment = async (commentId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/comments/${commentId}`));

export const listWorkTimeLogs = async (taskId: string): Promise<WorkTimeLog[]> =>
  unwrap(await apiClient.get(`${BASE}/tasks/${taskId}/time-logs`));

export const deleteWorkTimeLog = async (
  logId: string,
): Promise<{
  deleted: boolean;
  total_logged_minutes: number;
  /** True when the draft timesheet entry this log created was removed too */
  timesheet_entry_removed?: boolean;
}> => unwrap(await apiClient.delete(`${BASE}/time-logs/${logId}`));

export const logWorkTime = async (
  taskId: string,
  payload: { minutes: number; is_billable?: boolean; note?: string },
): Promise<{
  total_logged_minutes: number;
  /** Draft timesheet entry created because the project is linked to a client project */
  timesheet_entry_id?: string | null;
}> => unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/time-logs`, payload));

/** Client projects a WORK project can feed its logged time into */
export const listWorkClientProjects = async (): Promise<WorkClientProject[]> =>
  unwrap(await apiClient.get(`${BASE}/client-projects`));

// ─── Sprints ─────────────────────────────────────────────────────────────────

export const listWorkSprints = async (projectId: string): Promise<WorkSprint[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/sprints`));

export interface CreateWorkSprintPayload {
  name: string;
  goal?: string;
  start_date?: string;
  end_date?: string;
}

export const createWorkSprint = async (
  projectId: string,
  payload: CreateWorkSprintPayload,
): Promise<WorkSprint> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/sprints`, payload));

export interface UpdateWorkSprintPayload {
  name?: string;
  goal?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export const updateWorkSprint = async (
  sprintId: string,
  payload: UpdateWorkSprintPayload,
): Promise<WorkSprint> => unwrap(await apiClient.patch(`${BASE}/sprints/${sprintId}`, payload));

export const deleteWorkSprint = async (
  sprintId: string,
): Promise<{ deleted: boolean; movedToBacklogCount: number }> =>
  unwrap(await apiClient.delete(`${BASE}/sprints/${sprintId}`));

export const startWorkSprint = async (sprintId: string): Promise<WorkSprint> =>
  unwrap(await apiClient.post(`${BASE}/sprints/${sprintId}/start`, {}));

export const completeWorkSprint = async (
  sprintId: string,
): Promise<{ sprint: WorkSprint; rolledOverCount: number; completedPoints: number }> =>
  unwrap(await apiClient.post(`${BASE}/sprints/${sprintId}/complete`, {}));

// ─── Links ───────────────────────────────────────────────────────────────────

export const listWorkLinks = async (projectId: string): Promise<WorkTaskLink[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/links`));

export const addWorkTaskLink = async (
  taskId: string,
  payload: { target_task_id: string; link_type: WorkLinkType },
): Promise<WorkTaskLink> => unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/links`, payload));

export const deleteWorkTaskLink = async (linkId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/links/${linkId}`));

// ─── Automations ─────────────────────────────────────────────────────────────

export interface CreateWorkAutomationPayload {
  name: string;
  trigger_type: WorkAutomationRule['trigger_type'];
  conditions?: Record<string, unknown>;
  actions: Record<string, unknown>;
}

export const listWorkAutomations = async (projectId: string): Promise<WorkAutomationRule[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/automations`));

export const createWorkAutomation = async (
  projectId: string,
  payload: CreateWorkAutomationPayload,
): Promise<WorkAutomationRule> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/automations`, payload));

export interface UpdateWorkAutomationPayload {
  name?: string;
  is_enabled?: boolean;
  conditions?: Record<string, unknown>;
  actions?: Record<string, unknown>;
}

export const updateWorkAutomation = async (
  ruleId: string,
  payload: UpdateWorkAutomationPayload,
): Promise<WorkAutomationRule> =>
  unwrap(await apiClient.patch(`${BASE}/automations/${ruleId}`, payload));

export const deleteWorkAutomation = async (ruleId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/automations/${ruleId}`));

// ─── Docs (space pages) ──────────────────────────────────────────────────────

export const listWorkPages = async (projectId: string): Promise<WorkSpacePage[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/pages`));

export const createWorkPage = async (
  projectId: string,
  payload: { title: string; content?: string; parent_page_id?: string | null },
): Promise<WorkSpacePage> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/pages`, payload));

export const updateWorkPage = async (
  pageId: string,
  payload: {
    title?: string;
    content?: string;
    is_verified?: boolean;
    parent_page_id?: string | null;
    position?: number;
  },
): Promise<WorkSpacePage> => unwrap(await apiClient.patch(`${BASE}/pages/${pageId}`, payload));

export const deleteWorkPage = async (pageId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/pages/${pageId}`));

// ─── Insights ────────────────────────────────────────────────────────────────

export const getWorkInsights = async (projectId: string): Promise<WorkInsights> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/insights`));

// ─── Saved filters ───────────────────────────────────────────────────────────

export const listWorkFilters = async (projectId: string): Promise<WorkSavedFilter[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/filters`));

export const createWorkFilter = async (
  projectId: string,
  payload: { name: string; query: string; is_shared?: boolean },
): Promise<WorkSavedFilter> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/filters`, payload));

export const updateWorkFilter = async (
  filterId: string,
  payload: { name?: string; is_shared?: boolean },
): Promise<WorkSavedFilter> =>
  unwrap(await apiClient.patch(`${BASE}/filters/${filterId}`, payload));

export const deleteWorkFilter = async (filterId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/filters/${filterId}`));

// ─── Attachments ─────────────────────────────────────────────────────────────

export const listTaskAttachments = async (taskId: string): Promise<WorkTaskAttachment[]> =>
  unwrap(await apiClient.get(`${BASE}/tasks/${taskId}/attachments`));

export const addTaskAttachment = async (
  taskId: string,
  payload: { file_name: string; file_url: string; mime_type?: string; file_size?: number },
): Promise<WorkTaskAttachment> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/attachments`, payload));

export const deleteTaskAttachment = async (attachmentId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/attachments/${attachmentId}`));

// ─── Watchers ────────────────────────────────────────────────────────────────

export interface WorkWatchersResponse {
  task_id: string;
  watcher_ids: string[];
}

export const watchWorkTask = async (taskId: string): Promise<WorkWatchersResponse> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/watch`, {}));

export const unwatchWorkTask = async (taskId: string): Promise<WorkWatchersResponse> =>
  unwrap(await apiClient.delete(`${BASE}/tasks/${taskId}/watch`));

export const addWorkTaskWatcher = async (
  taskId: string,
  userId: string,
): Promise<WorkWatchersResponse> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/watchers`, { user_id: userId }));

export const removeWorkTaskWatcher = async (
  taskId: string,
  userId: string,
): Promise<WorkWatchersResponse> =>
  unwrap(await apiClient.delete(`${BASE}/tasks/${taskId}/watchers/${userId}`));

// ─── Task templates ──────────────────────────────────────────────────────────

export type WorkTemplatePayload = Partial<
  Pick<
    WorkTaskTemplate,
    | 'name'
    | 'title'
    | 'description'
    | 'task_type'
    | 'priority'
    | 'story_points'
    | 'labels'
    | 'sub_items'
  >
>;

export const listWorkTemplates = async (projectId: string): Promise<WorkTaskTemplate[]> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/templates`));

export const createWorkTemplate = async (
  projectId: string,
  payload: WorkTemplatePayload & { name: string; title: string },
): Promise<WorkTaskTemplate> =>
  unwrap(await apiClient.post(`${BASE}/projects/${projectId}/templates`, payload));

export const saveWorkTaskAsTemplate = async (
  taskId: string,
  name: string,
): Promise<WorkTaskTemplate> =>
  unwrap(await apiClient.post(`${BASE}/tasks/${taskId}/save-as-template`, { name }));

export const updateWorkTemplate = async (
  templateId: string,
  payload: WorkTemplatePayload,
): Promise<WorkTaskTemplate> =>
  unwrap(await apiClient.patch(`${BASE}/templates/${templateId}`, payload));

export const deleteWorkTemplate = async (templateId: string): Promise<{ deleted: boolean }> =>
  unwrap(await apiClient.delete(`${BASE}/templates/${templateId}`));

// ─── Customization ───────────────────────────────────────────────────────────

export interface WorkCustomizationPayload {
  task_types?: WorkTypeDef[];
  priorities?: WorkPriorityDef[];
  tab_settings?: WorkTabSettings;
  /** Removed key → kept key; tasks and templates on the removed one move */
  type_replacements?: Record<string, string>;
  priority_replacements?: Record<string, string>;
}

export interface WorkCustomizationResult {
  project: WorkProject;
  moved_types: Record<string, string>;
  moved_priorities: Record<string, string>;
}

export const updateWorkCustomization = async (
  projectId: string,
  payload: WorkCustomizationPayload,
): Promise<WorkCustomizationResult> =>
  unwrap(await apiClient.patch(`${BASE}/projects/${projectId}/customization`, payload));

/** Active tasks per type and per priority */
export const getWorkCustomizationUsage = async (
  projectId: string,
): Promise<{ types: Record<string, number>; priorities: Record<string, number> }> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/customization/usage`));

export const getWorkPreferences = async (projectId: string): Promise<WorkUserPrefs> =>
  unwrap(await apiClient.get(`${BASE}/projects/${projectId}/preferences`));

/** Merges the sent keys; null removes one */
export const saveWorkPreferences = async (
  projectId: string,
  prefs: { [K in keyof WorkUserPrefs]?: WorkUserPrefs[K] | null },
): Promise<WorkUserPrefs> =>
  unwrap(await apiClient.put(`${BASE}/projects/${projectId}/preferences`, prefs));
