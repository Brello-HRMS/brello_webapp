export type WorkStatusCategory = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED';
export type WorkFieldType =
  | 'TEXT'
  | 'NUMBER'
  | 'SELECT'
  | 'MULTI_SELECT'
  | 'DATE'
  | 'BOOLEAN'
  | 'URL';
/**
 * A key from the project's task types. EPIC and SUB_ITEM are built in; the
 * rest (TASK, STORY, BUG by default) can be renamed, archived or replaced.
 */
export type WorkTaskType = string;
/** A key from the project's priorities (URGENT, HIGH, MEDIUM, LOW by default) */
export type WorkTaskPriority = string;

export interface WorkTypeDef {
  key: string;
  label: string;
  color: string;
  /** Icon name from TYPE_ICONS in utils/workSchema */
  icon: string;
  /** Hidden when creating or changing tasks; existing tasks keep it */
  archived?: boolean;
}

export interface WorkPriorityDef {
  key: string;
  label: string;
  color: string;
  /** Icon name from PRIORITY_ICONS in utils/workSchema */
  icon: string;
  /** New tasks get this priority when none is chosen */
  is_default?: boolean;
}

export type WorkProjectTab =
  | 'board'
  | 'list'
  | 'backlog'
  | 'timeline'
  | 'workload'
  | 'docs'
  | 'reports';

export interface WorkTabSettings {
  hidden: WorkProjectTab[];
  order: WorkProjectTab[];
  default_tab: WorkProjectTab;
}

/** One person's layout for one project, saved on the server */
export interface WorkUserPrefs {
  card_fields?: string[];
  board_group?: string;
  list_group?: string;
  list_sort?: string;
  /** Visible List columns in display order */
  list_columns?: Array<{ key: string; width?: number }>;
  default_tab?: string;
}
export type WorkHealthStatus = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK';
export type WorkLinkType = 'BLOCKS' | 'IS_BLOCKED_BY' | 'RELATES_TO' | 'DUPLICATES';
export type WorkSprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';
export type WorkAutomationTrigger = 'ON_STATUS_CHANGE' | 'ON_TASK_CREATED' | 'ON_ALL_SUBITEMS_DONE';

/** Row returned by GET /work/projects */
export interface WorkProjectSummary {
  id: string;
  name: string;
  key_prefix: string;
  /** Prefixes used before a rename; their keys still open tasks */
  previous_key_prefixes?: string[];
  color: string;
  health_status: WorkHealthStatus;
  inbound_email_token?: string | null;
  /** Sprints mode; missing (older server) means on */
  sprints_enabled?: boolean;
  task_count: number;
  /** For drawing this project's type and priority icons outside the project */
  task_types?: WorkTypeDef[] | null;
  priorities?: WorkPriorityDef[] | null;
  description?: string | null;
  updated_at?: string;
  /** Top-level items in a DONE-category status */
  done_count?: number;
  /** Open items past their due date */
  overdue_count?: number;
}

/** Full project entity returned inside the board payload */
export interface WorkProject {
  id: string;
  name: string;
  key_prefix: string;
  previous_key_prefixes?: string[];
  description: string | null;
  color: string;
  owner_id: string;
  health_status: WorkHealthStatus;
  task_seq: number;
  inbound_email_token: string | null;
  /** Sprints mode (backlog, sprints, story points); missing (older server) means on */
  sprints_enabled?: boolean;
  /** Client project whose timesheet receives time logged here; null/missing = not linked */
  client_project_id?: string | null;
  /**
   * Per-person weekly limit for the workload view: story points in Sprints
   * mode, tasks in Simple mode. Missing on older servers (treated as 10).
   */
  workload_capacity?: number;
  /** Custom task types; null/missing = the defaults */
  task_types?: WorkTypeDef[] | null;
  /** Custom priorities, highest first; null/missing = the defaults */
  priorities?: WorkPriorityDef[] | null;
  /** Hidden / ordered tabs and the default tab; null/missing = all tabs */
  tab_settings?: WorkTabSettings | null;
  created_at: string;
  updated_at: string;
}

/** A client project (Projects module) a WORK project can be linked to */
export interface WorkClientProject {
  id: string;
  name: string;
  project_status: string;
  client_name: string | null;
}

export interface WorkWorkflowStatus {
  id: string;
  project_id: string;
  name: string;
  category: WorkStatusCategory;
  color: string;
  position: number;
  wip_limit: number | null;
  is_default: boolean;
  allowed_next_status_ids: string[] | null;
  require_resolution: boolean;
}

export interface WorkFieldOption {
  label: string;
  value: string;
  color?: string;
}

export interface WorkCustomField {
  id: string;
  project_id: string;
  key: string;
  label: string;
  field_type: WorkFieldType;
  options: WorkFieldOption[];
  is_required: boolean;
  show_on_card: boolean;
  position: number;
}

export type WorkRecurrenceFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface WorkRecurrence {
  frequency: WorkRecurrenceFrequency;
  interval: number;
  /** WEEKLY only: 0 = Sunday … 6 = Saturday */
  weekdays?: number[];
  anchor_date: string;
  end_date?: string | null;
}

export interface WorkTask {
  id: string;
  project_id: string;
  task_key: string;
  parent_task_id: string | null;
  sprint_id: string | null;
  epic_id: string | null;
  status_id: string;
  task_type: WorkTaskType;
  title: string;
  /** Left out of board responses (except triage items); the task detail has it */
  description?: string | null;
  /** Board responses only: the description's first words as plain text */
  description_preview?: string;
  /** Board responses only: number of comments */
  comment_count?: number;
  priority: WorkTaskPriority;
  assignee_id: string | null;
  reporter_id: string;
  start_date: string | null;
  due_date: string | null;
  story_points: number | null;
  logged_minutes: number;
  resolution: string | null;
  is_triage: boolean;
  position: number;
  is_flagged: boolean;
  labels: string[];
  custom_values: Record<string, unknown>;
  /** Repeat rule; copies are created nightly on each occurrence date. */
  recurrence?: WorkRecurrence | null;
  /** Due date of the next copy, or null when the series has ended. */
  recurrence_next_date?: string | null;
  /** On a generated copy: the task whose repeat rule created it. */
  recurrence_source_id?: string | null;
  /** People who get told about this task's changes; missing on older servers */
  watcher_ids?: string[];
  created_at: string;
  updated_at: string;
}

export interface WorkTeamMember {
  id: string;
  name: string;
  email: string;
}

export interface WorkBoardResponse {
  project: WorkProject;
  statuses: WorkWorkflowStatus[];
  customFields: WorkCustomField[];
  tasks: WorkTask[];
  teamMembers: WorkTeamMember[];
}

export interface WorkComment {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  is_internal: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkActivity {
  id: string;
  actor_id: string;
  action: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  /** For automation entries, the name of the rule that made the change */
  description?: string | null;
  created_at: string;
}

export interface WorkTaskDetailResponse {
  task: WorkTask;
  subItems: WorkTask[];
  comments: WorkComment[];
  activities: WorkActivity[];
}

export interface WorkTimeLog {
  id: string;
  project_id: string;
  task_id: string;
  user_id: string;
  minutes: number;
  is_billable: boolean;
  note: string | null;
  logged_date: string;
  /** Timesheet entry this log created, when the project is linked */
  timesheet_entry_id?: string | null;
  created_at: string;
}

export interface WorkSprint {
  id: string;
  project_id: string;
  name: string;
  goal: string | null;
  start_date: string | null;
  end_date: string | null;
  sprint_status: WorkSprintStatus;
  completed_points: number;
  created_at: string;
}

export interface WorkTaskLink {
  id: string;
  project_id: string;
  source_task_id: string;
  target_task_id: string;
  link_type: WorkLinkType;
}

export interface WorkAutomationRule {
  id: string;
  project_id: string;
  name: string;
  trigger_type: WorkAutomationTrigger;
  conditions: Record<string, unknown>;
  actions: { set_status_id?: string; flag_task?: boolean } & Record<string, unknown>;
  is_enabled: boolean;
  created_at: string;
}

export interface WorkSpacePage {
  id: string;
  project_id: string;
  parent_page_id: string | null;
  title: string;
  content: string;
  author_id: string;
  is_verified: boolean;
  /** Order among sibling pages; missing until the server migration has run */
  position?: number;
  created_at: string;
  updated_at: string;
}

export interface WorkSavedFilter {
  id: string;
  project_id: string;
  owner_id: string;
  name: string;
  query: string;
  /** Visible to everyone in the project; otherwise only to its owner */
  is_shared: boolean;
}

/** A reusable task preset for one project */
export interface WorkTaskTemplate {
  id: string;
  project_id: string;
  owner_id: string;
  name: string;
  title: string;
  description: string | null;
  task_type: WorkTaskType;
  priority: WorkTaskPriority;
  story_points: number | null;
  labels: string[];
  /** Titles of the sub-items each new task gets */
  sub_items: string[];
}

export interface WorkTaskAttachment {
  id: string;
  task_id: string;
  uploaded_by: string;
  file_name: string;
  file_url: string;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}

export interface WorkBurndownPoint {
  date: string;
  day: string;
  ideal: number;
  actual: number | null;
}

export interface WorkInsights {
  totalTasks: number;
  completedTasks: number;
  completionPct: number;
  flaggedCount: number;
  triageCount: number;
  byStatus: Array<{
    status_id: string;
    name: string;
    category: WorkStatusCategory;
    color: string;
    count: number;
  }>;
  velocity: Array<{ name: string; points: number }>;
  /** One point per sprint day; `actual` is null for future days and days before tracking began */
  burndown: WorkBurndownPoint[];
  burndownSprint: {
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    sprint_status: WorkSprintStatus;
  } | null;
  /** First day with recorded burndown data */
  burndownTrackedSince: string | null;
  epicRollups: Array<{
    epic_id: string;
    task_key: string;
    title: string;
    total: number;
    done: number;
    pct: number;
  }>;
  totalLoggedMinutes: number;
  billableMinutes: number;
}
