import { describe, expect, it } from 'vitest';

import { buildOpenBlockers, describeBlockers } from './blockers';

import type { WorkTask, WorkTaskLink } from '../types/workTypes';

const task = (id: string, status_id = 'open') =>
  ({ id, task_key: id.toUpperCase(), status_id }) as WorkTask;
const link = (source: string, target: string, link_type: WorkTaskLink['link_type']) =>
  ({
    id: `${source}-${target}`,
    project_id: 'p',
    source_task_id: source,
    target_task_id: target,
    link_type,
  }) as WorkTaskLink;

describe('buildOpenBlockers', () => {
  const tasks = new Map([
    ['a', task('a')],
    ['b', task('b')],
    ['c', task('c', 'done')],
  ]);
  const done = new Set(['done']);

  it('reads both link directions', () => {
    const map = buildOpenBlockers(
      [link('a', 'b', 'BLOCKS'), link('a', 'b', 'IS_BLOCKED_BY')],
      tasks,
      done,
    );
    expect(map.get('b')?.map((t) => t.id)).toEqual(['a']);
    expect(map.get('a')?.map((t) => t.id)).toEqual(['b']);
  });

  it('ignores done, missing and non-blocking links', () => {
    const map = buildOpenBlockers(
      [link('c', 'b', 'BLOCKS'), link('x', 'b', 'BLOCKS'), link('a', 'b', 'RELATES_TO')],
      tasks,
      done,
    );
    expect(map.size).toBe(0);
  });

  it('summarises long lists', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((id) => task(id));
    expect(describeBlockers(many)).toBe('A, B, C and 2 more');
  });
});
