import type {
  WorkAutomationRule,
  WorkAutomationTrigger,
  WorkWorkflowStatus,
} from '../../types/workTypes';

export const TRIGGER_META: Record<
  WorkAutomationTrigger,
  { label: string; phrase: string; hint: string }
> = {
  ON_STATUS_CHANGE: {
    label: 'Status changes',
    phrase: 'When a task’s status changes',
    hint: 'Runs every time a person moves a task to another status. Status changes made by automations don’t trigger it.',
  },
  ON_TASK_CREATED: {
    label: 'Task is created',
    phrase: 'When a task is created',
    hint: 'Runs when a task is added to this project, including copies and email intake.',
  },
  ON_ALL_SUBITEMS_DONE: {
    label: 'All sub-items are done',
    phrase: 'When all sub-items are done',
    hint: 'Runs on the parent task when its last open sub-item moves to a Done status.',
  },
};

export const TRIGGER_ORDER: WorkAutomationTrigger[] = [
  'ON_STATUS_CHANGE',
  'ON_TASK_CREATED',
  'ON_ALL_SUBITEMS_DONE',
];

/** "set status to Done and flag the task" */
export const describeActions = (
  rule: Pick<WorkAutomationRule, 'actions'>,
  statusById: Map<string, WorkWorkflowStatus>,
): string => {
  const parts: string[] = [];
  const statusId = rule.actions?.set_status_id;
  if (typeof statusId === 'string') {
    parts.push(`set status to ${statusById.get(statusId)?.name ?? 'a deleted status'}`);
  }
  if (rule.actions?.flag_task === true) parts.push('flag the task');
  return parts.length ? parts.join(' and ') : 'do nothing';
};
