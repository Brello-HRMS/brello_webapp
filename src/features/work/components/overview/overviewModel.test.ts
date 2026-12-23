import { describe, expect, it } from 'vitest';

import { buildOverview } from './overviewModel';

import type { WorkTask, WorkWorkflowStatus } from '../../types/workTypes';

const status = (id: string, category: WorkWorkflowStatus['category']) =>
  ({ id, name: id, category, color: '#000', position: 0 }) as WorkWorkflowStatus;

const task = (over: Partial<WorkTask>): WorkTask =>
  ({
    id: Math.random().toString(36).slice(2),
    status_id: 'todo',
    assignee_id: null,
    due_date: null,
    is_triage: false,
    updated_at: '2026-12-01T00:00:00Z',
    ...over,
  }) as WorkTask;

const statuses = [status('todo', 'TODO'), status('doing', 'IN_PROGRESS'), status('done', 'DONE')];
const done = new Set(['done']);

describe('buildOverview', () => {
  it('counts progress, overdue and due-this-week items, ignoring triage', () => {
    const o = buildOverview(
      [
        task({ status_id: 'done' }),
        task({ status_id: 'doing', due_date: '2026-12-20', assignee_id: 'a' }),
        task({ due_date: '2026-12-25', assignee_id: 'a' }),
        task({ due_date: '2027-02-01', assignee_id: 'b' }),
        task({ is_triage: true }),
      ],
      statuses,
      done,
      '2026-12-23',
    );
    expect(o.total).toBe(4);
    expect(o.done).toBe(1);
    expect(o.percentDone).toBe(25);
    expect(o.inProgress).toBe(1);
    expect(o.overdue).toBe(1);
    expect(o.dueThisWeek).toBe(1);
    expect(o.dueSoon.map((t) => t.due_date)).toEqual(['2026-12-20', '2026-12-25']);
    expect(o.byStatus.map((s) => s.count)).toEqual([2, 1, 1]);
    expect(o.workload).toEqual([
      { assigneeId: 'a', open: 2, overdue: 1 },
      { assigneeId: 'b', open: 1, overdue: 0 },
    ]);
  });

  it('puts unassigned work last and handles an empty project', () => {
    const o = buildOverview(
      [task({}), task({}), task({ assignee_id: 'a' })],
      statuses,
      done,
      '2026-12-23',
    );
    expect(o.workload.map((w) => w.assigneeId)).toEqual(['a', null]);
    expect(buildOverview([], statuses, done, '2026-12-23').percentDone).toBe(0);
  });
});
