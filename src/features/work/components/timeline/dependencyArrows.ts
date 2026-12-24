import type { WorkTaskLink } from '../../types/workTypes';
import type { DaySpan } from './timelineUtils';

/** Where a task's bar is drawn: pixel geometry plus its dates */
export interface BarPlacement {
  row: number;
  left: number;
  width: number;
  span: DaySpan;
  isDone: boolean;
}

export interface DependencyEdge {
  id: string;
  blockerId: string;
  blockedId: string;
  /** The blocked task starts on or before the day its blocker ends */
  conflict: boolean;
  path: string;
}

/** Pixels the connector runs out of / into a bar before turning */
const STUB = 8;

/**
 * SVG path from the end of the blocker's bar to the start of the blocked bar.
 * When there is no room to go straight across, it routes back along the gap
 * between the two rows.
 */
export const connectorPath = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  rowHeight: number,
): string => {
  if (to.x - from.x >= STUB * 2) {
    const midX = from.x + STUB;
    return `M ${from.x} ${from.y} H ${midX} V ${to.y} H ${to.x}`;
  }
  const gapY = to.y > from.y ? to.y - rowHeight / 2 : to.y + rowHeight / 2;
  return [
    `M ${from.x} ${from.y}`,
    `H ${from.x + STUB}`,
    `V ${gapY}`,
    `H ${to.x - STUB}`,
    `V ${to.y}`,
    `H ${to.x}`,
  ].join(' ');
};

/**
 * One edge per blocking link whose two tasks both have a bar on screen.
 * "A blocks B" and "B is blocked by A" are the same edge and drawn once.
 * Once either task is done the order no longer matters, so it is not a conflict.
 */
export const buildDependencyEdges = (
  links: WorkTaskLink[],
  placements: Map<string, BarPlacement>,
  rowHeight: number,
): DependencyEdge[] => {
  const seen = new Set<string>();
  const edges: DependencyEdge[] = [];
  for (const link of links) {
    let blockerId: string;
    let blockedId: string;
    if (link.link_type === 'BLOCKS') {
      blockerId = link.source_task_id;
      blockedId = link.target_task_id;
    } else if (link.link_type === 'IS_BLOCKED_BY') {
      blockerId = link.target_task_id;
      blockedId = link.source_task_id;
    } else {
      continue;
    }
    const id = `${blockerId}>${blockedId}`;
    if (seen.has(id)) continue;
    const blocker = placements.get(blockerId);
    const blocked = placements.get(blockedId);
    if (!blocker || !blocked || blockerId === blockedId) continue;
    seen.add(id);

    const conflict = !blocker.isDone && !blocked.isDone && blocked.span.start <= blocker.span.end;
    const from = { x: blocker.left + blocker.width, y: blocker.row * rowHeight + rowHeight / 2 };
    const to = { x: blocked.left, y: blocked.row * rowHeight + rowHeight / 2 };
    edges.push({ id, blockerId, blockedId, conflict, path: connectorPath(from, to, rowHeight) });
  }
  return edges;
};
