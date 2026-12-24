import { describe, expect, it } from 'vitest';

import { bucketFor, buildWorkload, buildWorkloadColumns, startOfWeek } from './workload';

import type { WorkTask } from '../types/workTypes';

const task = (over: Partial<WorkTask>) =>
  ({
    id: Math.random().toString(36).slice(2),
    task_type: 'TASK',
    status_id: 'open',
    assignee_id: 'u1',
    due_date: null,
    start_date: null,
    story_points: null,
    is_triage: false,
    ...over,
  }) as WorkTask;

// Monday 2026-12-21 .. Sunday 2027-01-03 (two weeks)
const opts = { weekStart: '2026-12-21', weeks: 2, today: '2026-12-23' };

describe('startOfWeek', () => {
  it('returns the Monday', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-21')).toBe('2026-12-21');
  });
});

describe('buildWorkloadColumns', () => {
  it('has overdue, one column per week, later and no date', () => {
    const cols = buildWorkloadColumns('2026-12-21', 2);
    expect(cols.map((c) => c.id)).toEqual(['overdue', '2026-12-21', '2026-12-28', 'later', 'none']);
    expect(cols[1].label).toBe('21 Dec – 27');
    expect(cols[2].label).toBe('28 Dec – 3 Jan');
  });
});

describe('bucketFor', () => {
  it('uses the due date, then the start date', () => {
    expect(bucketFor({ due_date: '2026-12-30', start_date: '2026-12-22' }, opts)).toBe(
      '2026-12-28',
    );
    expect(bucketFor({ due_date: null, start_date: '2026-12-24' }, opts)).toBe('2026-12-21');
  });

  it('puts past-due work in overdue and undated work in no date', () => {
    expect(bucketFor({ due_date: '2026-12-22', start_date: null }, opts)).toBe('overdue');
    expect(bucketFor({ due_date: null, start_date: null }, opts)).toBe('none');
  });

  it('puts work after the range in later, and early starts in the first week', () => {
    expect(bucketFor({ due_date: '2027-01-04', start_date: null }, opts)).toBe('later');
    expect(bucketFor({ due_date: null, start_date: '2026-12-01' }, opts)).toBe('2026-12-21');
  });
});

describe('buildWorkload', () => {
  const done = new Set(['done']);

  it('skips epics, triage and done tasks', () => {
    const rows = buildWorkload(
      [
        task({ task_type: 'EPIC' }),
        task({ is_triage: true }),
        task({ status_id: 'done' }),
        task({ due_date: '2026-12-24' }),
      ],
      done,
      { ...opts, usePoints: false, capacity: 5 },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].totalTasks).toBe(1);
  });

  it('sums points per week and flags weeks over capacity', () => {
    const rows = buildWorkload(
      [
        task({ due_date: '2026-12-24', story_points: 5 }),
        task({ due_date: '2026-12-26', story_points: 3 }),
        task({ due_date: '2026-12-29', story_points: 2 }),
      ],
      done,
      { ...opts, usePoints: true, capacity: 6 },
    );
    expect(rows[0].cells.get('2026-12-21')?.load).toBe(8);
    expect(rows[0].cells.get('2026-12-28')?.load).toBe(2);
    expect(rows[0].overloadedWeeks).toBe(1);
  });

  it('sorts overloaded people first and unassigned last', () => {
    const rows = buildWorkload(
      [
        task({ assignee_id: null, due_date: '2026-12-24' }),
        task({ assignee_id: null, due_date: '2026-12-24' }),
        task({ assignee_id: 'u1', due_date: '2026-12-24' }),
        task({ assignee_id: 'u2', due_date: '2026-12-24' }),
        task({ assignee_id: 'u2', due_date: '2026-12-25' }),
      ],
      done,
      { ...opts, usePoints: false, capacity: 1 },
    );
    expect(rows.map((r) => r.assigneeId)).toEqual(['u2', 'u1', null]);
    expect(rows[2].overloadedWeeks).toBe(0);
  });
});
