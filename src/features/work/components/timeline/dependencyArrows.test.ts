import { describe, expect, it } from 'vitest';

import { buildDependencyEdges, connectorPath, type BarPlacement } from './dependencyArrows';

import type { WorkTaskLink } from '../../types/workTypes';

const link = (source: string, target: string, link_type: WorkTaskLink['link_type']) =>
  ({
    id: `${source}-${target}-${link_type}`,
    project_id: 'p',
    source_task_id: source,
    target_task_id: target,
    link_type,
  }) as WorkTaskLink;

const place = (row: number, start: string, end: string, left: number, isDone = false) =>
  ({ row, left, width: 40, span: { start, end }, isDone }) as BarPlacement;

describe('connectorPath', () => {
  it('goes straight across when there is room', () => {
    expect(connectorPath({ x: 10, y: 18 }, { x: 60, y: 54 }, 36)).toBe('M 10 18 H 18 V 54 H 60');
  });

  it('routes back through the row gap when the target starts earlier', () => {
    expect(connectorPath({ x: 100, y: 18 }, { x: 50, y: 54 }, 36)).toBe(
      'M 100 18 H 108 V 36 H 42 V 54 H 50',
    );
  });
});

describe('buildDependencyEdges', () => {
  const placements = new Map([
    ['a', place(0, '2026-12-01', '2026-12-05', 0)],
    ['b', place(1, '2026-12-08', '2026-12-10', 200)],
    ['c', place(2, '2026-12-04', '2026-12-06', 100)],
    ['d', place(3, '2026-12-01', '2026-12-02', 0, true)],
  ]);

  it('reads both directions and draws a pair once', () => {
    const edges = buildDependencyEdges(
      [link('a', 'b', 'BLOCKS'), link('b', 'a', 'IS_BLOCKED_BY'), link('a', 'c', 'RELATES_TO')],
      placements,
      36,
    );
    expect(edges.map((e) => e.id)).toEqual(['a>b']);
    expect(edges[0].conflict).toBe(false);
  });

  it('flags a task that starts before its blocker ends', () => {
    const [edge] = buildDependencyEdges([link('c', 'a', 'IS_BLOCKED_BY')], placements, 36);
    expect(edge).toMatchObject({ blockerId: 'a', blockedId: 'c', conflict: true });
  });

  it('skips tasks without a bar and ignores done tasks for conflicts', () => {
    const edges = buildDependencyEdges(
      [link('a', 'zzz', 'BLOCKS'), link('a', 'd', 'BLOCKS')],
      placements,
      36,
    );
    expect(edges).toHaveLength(1);
    expect(edges[0].conflict).toBe(false);
  });
});
