import { useMemo, type ReactNode } from 'react';
import { Flag } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { formatRelative, formatShortDate, getDueState, todayIso } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { MemberAvatar, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { buildOverview } from './overviewModel';
import styles from './Overview.module.scss';

import type { WorkTask } from '../../types/workTypes';

/** Project summary: progress, where work sits, what is due, and who has it. */
export const OverviewView = () => {
  const { projectId, openTask } = useWorkProjectContext();
  const {
    board,
    statuses,
    statusById,
    memberById,
    topLevelTasks,
    doneStatusIds,
    isLoading,
    isError,
    refetch,
  } = useWorkBoard(projectId);

  const overview = useMemo(
    () => buildOverview(topLevelTasks, statuses, doneStatusIds, todayIso()),
    [topLevelTasks, statuses, doneStatusIds],
  );

  if (isLoading) return <WorkSkeleton rows={6} />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  if (overview.total === 0) {
    return (
      <WorkEmptyState
        title="Nothing to summarise yet"
        description="Once this project has work items, you'll see progress, due dates and workload here."
      />
    );
  }

  const busiest = Math.max(...overview.workload.map((w) => w.open), 1);

  const taskRow = (task: WorkTask, meta: ReactNode) => {
    const status = statusById.get(task.status_id);
    return (
      <li key={task.id}>
        <button type="button" className={styles.taskRow} onClick={() => openTask(task.id)}>
          <TaskTypeIcon type={task.task_type} size={13} />
          <span className={styles.taskKey}>{task.task_key}</span>
          <span className={styles.taskTitle}>{task.title}</span>
          {status && (
            <span className={styles.taskStatus}>
              <span className={styles.dot} style={{ backgroundColor: status.color }} />
              {status.name}
            </span>
          )}
          {meta}
        </button>
      </li>
    );
  };

  return (
    <div className={styles.overview}>
      <section className={styles.progress} aria-label="Progress">
        <dl className={styles.stats}>
          <div>
            <dt>Work items</dt>
            <dd>{overview.total}</dd>
          </div>
          <div>
            <dt>In progress</dt>
            <dd>{overview.inProgress}</dd>
          </div>
          <div>
            <dt>Done</dt>
            <dd>{overview.done}</dd>
          </div>
          <div>
            <dt>Due this week</dt>
            <dd>{overview.dueThisWeek}</dd>
          </div>
          <div>
            <dt>Overdue</dt>
            <dd className={cx(overview.overdue > 0 && styles.overdueValue)}>{overview.overdue}</dd>
          </div>
        </dl>
        <div className={styles.progressBarRow}>
          <div
            className={styles.progressBar}
            role="progressbar"
            aria-valuenow={overview.percentDone}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Share of work items done"
          >
            {overview.byStatus
              .filter((s) => s.count > 0)
              .map(({ status, count }) => (
                <span
                  key={status.id}
                  style={{
                    width: `${(count / overview.total) * 100}%`,
                    backgroundColor: status.color,
                  }}
                  title={`${status.name}: ${count}`}
                />
              ))}
          </div>
          <span className={styles.percent}>{overview.percentDone}% done</span>
        </div>
      </section>

      <div className={styles.grid}>
        <section className={styles.panel} aria-labelledby="overview-status">
          <h2 id="overview-status" className={styles.panelTitle}>
            By status
          </h2>
          <ul className={styles.statusList}>
            {overview.byStatus.map(({ status, count }) => (
              <li key={status.id}>
                <span className={styles.dot} style={{ backgroundColor: status.color }} />
                <span className={styles.statusName}>{status.name}</span>
                <span className={styles.statusBar}>
                  <span
                    style={{
                      width: `${(count / overview.total) * 100}%`,
                      backgroundColor: status.color,
                    }}
                  />
                </span>
                <span className={styles.count}>{count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.panel} aria-labelledby="overview-workload">
          <h2 id="overview-workload" className={styles.panelTitle}>
            Open work by person
          </h2>
          {overview.workload.length === 0 ? (
            <p className={styles.empty}>Everything is done.</p>
          ) : (
            <ul className={styles.workload}>
              {overview.workload.map((row) => {
                const member = row.assigneeId ? memberById.get(row.assigneeId) : null;
                return (
                  <li key={row.assigneeId ?? 'none'}>
                    <MemberAvatar member={member} size="sm" />
                    <span className={styles.personName}>
                      {member?.name ?? (row.assigneeId ? 'Former member' : 'Unassigned')}
                    </span>
                    <span className={styles.statusBar}>
                      <span style={{ width: `${(row.open / busiest) * 100}%` }} />
                    </span>
                    <span className={styles.count}>
                      {row.open}
                      {row.overdue > 0 && (
                        <span className={styles.overdueNote}> · {row.overdue} overdue</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="overview-due">
          <h2 id="overview-due" className={styles.panelTitle}>
            Due soon
          </h2>
          {overview.dueSoon.length === 0 ? (
            <p className={styles.empty}>Nothing open is due in the next 7 days.</p>
          ) : (
            <ul className={styles.taskList}>
              {overview.dueSoon.map((task) =>
                taskRow(
                  task,
                  <span
                    className={cx(styles.due, styles[`due_${getDueState(task.due_date, false)}`])}
                  >
                    <Flag size={12} aria-hidden />
                    {formatShortDate(task.due_date)}
                  </span>,
                ),
              )}
            </ul>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="overview-recent">
          <h2 id="overview-recent" className={styles.panelTitle}>
            Recently updated
          </h2>
          <ul className={styles.taskList}>
            {overview.recent.map((task) =>
              taskRow(task, <span className={styles.when}>{formatRelative(task.updated_at)}</span>),
            )}
          </ul>
        </section>
      </div>
    </div>
  );
};

export default OverviewView;
