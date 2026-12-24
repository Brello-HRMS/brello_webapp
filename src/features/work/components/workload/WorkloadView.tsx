import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { ChevronDown, ChevronLeft, ChevronRight, Users } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { matchesFilters } from '../../utils/taskFilters';
import {
  buildWorkload,
  buildWorkloadColumns,
  startOfWeek,
  type WorkloadCell,
} from '../../utils/workload';
import { cx } from '../../utils/cx';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { MemberAvatar, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import styles from './Workload.module.scss';

const WEEKS = 4;
const ISO = 'YYYY-MM-DD';

/**
 * Open work per person, week by week, against the project's weekly capacity.
 * Points in sprints mode, task counts in simple mode.
 */
export const WorkloadView = () => {
  const { projectId, filters, openTask } = useWorkProjectContext();
  const { board, memberById, doneStatusIds, sprintsEnabled, isLoading, isError, refetch } =
    useWorkBoard(projectId);
  const thisWeek = startOfWeek(moment().format(ISO));
  const [weekStart, setWeekStart] = useState(thisWeek);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const capacity = board?.project.workload_capacity ?? 10;
  const unit = sprintsEnabled ? 'pts' : 'tasks';
  const columns = useMemo(() => buildWorkloadColumns(weekStart, WEEKS), [weekStart]);

  const rows = useMemo(() => {
    const tasks = (board?.tasks ?? []).filter((t) => matchesFilters(t, filters, doneStatusIds));
    return buildWorkload(tasks, doneStatusIds, {
      weekStart,
      weeks: WEEKS,
      usePoints: sprintsEnabled,
      capacity,
    });
  }, [board?.tasks, filters, doneStatusIds, weekStart, sprintsEnabled, capacity]);

  const unestimated = useMemo(
    () =>
      sprintsEnabled
        ? rows.reduce(
            (n, r) =>
              n +
              [...r.cells.values()].reduce(
                (m, c) => m + c.tasks.filter((t) => t.story_points === null).length,
                0,
              ),
            0,
          )
        : 0,
    [rows, sprintsEnabled],
  );

  if (isLoading) return <WorkSkeleton rows={8} />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const shiftWeeks = (n: number) => setWeekStart((w) => moment(w, ISO).add(n, 'weeks').format(ISO));

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        <div className={styles.weekNav}>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => shiftWeeks(-WEEKS)}
            aria-label="Earlier weeks"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={styles.todayButton}
            disabled={weekStart === thisWeek}
            onClick={() => setWeekStart(thisWeek)}
          >
            This week
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => shiftWeeks(WEEKS)}
            aria-label="Later weeks"
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <span className={styles.hint}>
          Capacity {capacity} {unit} per person per week ·{' '}
          <Link to={`/work/${projectId}/settings?section=general`} className={styles.link}>
            Change
          </Link>
          {unestimated > 0 && (
            <>
              {' '}
              · {unestimated} open {unestimated === 1 ? 'task has' : 'tasks have'} no estimate and{' '}
              {unestimated === 1 ? 'counts' : 'count'} as 0
            </>
          )}
        </span>
      </div>

      {rows.length === 0 ? (
        <WorkEmptyState
          icon={<Users size={28} />}
          title="No open work"
          description="Tasks that are not done show up here by assignee and due date."
        />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col" className={styles.personHead}>
                  Person
                </th>
                {columns.map((c) => (
                  <th
                    key={c.id}
                    scope="col"
                    className={cx(c.id === thisWeek && styles.currentWeek)}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = row.assigneeId ?? 'unassigned';
                const isOpen = expanded.has(key);
                const member = row.assigneeId ? memberById.get(row.assigneeId) : null;
                return (
                  <Fragment key={key}>
                    <tr className={styles.row}>
                      <th scope="row" className={styles.personCell}>
                        <button
                          type="button"
                          className={styles.personButton}
                          aria-expanded={isOpen}
                          onClick={() => toggle(key)}
                        >
                          {isOpen ? (
                            <ChevronDown size={14} aria-hidden />
                          ) : (
                            <ChevronRight size={14} aria-hidden />
                          )}
                          {row.assigneeId ? (
                            <MemberAvatar
                              member={
                                member ?? { id: row.assigneeId, name: 'Former member', email: '' }
                              }
                              size="sm"
                              withName
                            />
                          ) : (
                            <MemberAvatar member={null} size="sm" withName />
                          )}
                          <span className={styles.count}>{row.totalTasks}</span>
                        </button>
                      </th>
                      {columns.map((c) => (
                        <LoadCell
                          key={c.id}
                          cell={row.cells.get(c.id)}
                          capacity={c.isWeek && row.assigneeId ? capacity : null}
                          isOverdue={c.id === 'overdue'}
                          unit={unit}
                          usePoints={sprintsEnabled}
                        />
                      ))}
                    </tr>
                    {isOpen && (
                      <tr className={styles.detailRow}>
                        <td />
                        {columns.map((c) => (
                          <td key={c.id} className={styles.detailCell}>
                            {(row.cells.get(c.id)?.tasks ?? []).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                className={styles.taskChip}
                                title={`${t.task_key} ${t.title}`}
                                onClick={() => openTask(t.id)}
                              >
                                <span className={styles.taskMeta}>
                                  <TaskTypeIcon type={t.task_type} size={12} />
                                  <span className={styles.taskKey}>{t.task_key}</span>
                                  {sprintsEnabled && t.story_points !== null && (
                                    <span className={styles.taskPoints}>{t.story_points}</span>
                                  )}
                                </span>
                                <span className={styles.taskTitle}>{t.title}</span>
                              </button>
                            ))}
                          </td>
                        ))}
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const LoadCell = ({
  cell,
  capacity,
  isOverdue,
  unit,
  usePoints,
}: {
  cell: WorkloadCell | undefined;
  /** Set on week columns of assigned rows */
  capacity: number | null;
  isOverdue: boolean;
  unit: string;
  usePoints: boolean;
}) => {
  if (!cell) return <td className={styles.cell} />;
  const over = capacity !== null && cell.load > capacity;
  const ratio = capacity ? Math.min(cell.load / capacity, 1) : 0;
  const taskText = `${cell.tasks.length} task${cell.tasks.length === 1 ? '' : 's'}`;
  return (
    <td
      className={cx(styles.cell, over && styles.cellOver, isOverdue && styles.cellOverdue)}
      title={usePoints ? `${cell.load} pts · ${taskText}` : taskText}
    >
      <span className={styles.load}>
        {cell.load}
        <span className={styles.unit}> {unit}</span>
      </span>
      {capacity !== null && (
        <span className={styles.meter} aria-hidden>
          <span
            className={cx(styles.meterFill, over && styles.meterFillOver)}
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
      )}
      {over && <span className={styles.overText}>Over by {cell.load - (capacity ?? 0)}</span>}
    </td>
  );
};

export default WorkloadView;
