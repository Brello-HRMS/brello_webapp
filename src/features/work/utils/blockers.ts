import type { WorkTask, WorkTaskLink } from '../types/workTypes';

/**
 * Open blockers per task id. A blocks B when A → B is "blocks" or
 * B → A is "is blocked by". A blocker stops counting once it is in a
 * done status or no longer on the board (deleted).
 */
export const buildOpenBlockers = (
  links: WorkTaskLink[],
  taskById: Map<string, WorkTask>,
  doneStatusIds: Set<string>,
): Map<string, WorkTask[]> => {
  const result = new Map<string, WorkTask[]>();
  const add = (blockedId: string, blockerId: string) => {
    const blocker = taskById.get(blockerId);
    if (!blocker || !taskById.has(blockedId) || doneStatusIds.has(blocker.status_id)) return;
    const list = result.get(blockedId) ?? [];
    if (!list.some((t) => t.id === blocker.id)) list.push(blocker);
    result.set(blockedId, list);
  };
  for (const link of links) {
    if (link.link_type === 'BLOCKS') add(link.target_task_id, link.source_task_id);
    else if (link.link_type === 'IS_BLOCKED_BY') add(link.source_task_id, link.target_task_id);
  }
  return result;
};

/** "ABC-1, ABC-2 and 3 more" */
export const describeBlockers = (blockers: WorkTask[], max = 3): string => {
  const keys = blockers.map((b) => b.task_key);
  if (keys.length <= max) return keys.join(', ');
  return `${keys.slice(0, max).join(', ')} and ${keys.length - max} more`;
};
