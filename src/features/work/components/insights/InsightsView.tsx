import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import moment from 'moment';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkInsights } from '../../hooks/useWorkProjectResources';
import { formatMinutes, formatShortDate } from '../../utils/workFormat';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { BurndownChart } from './BurndownChart';
import { formatNumber } from './chartUtils';
import { ChartDataTable, InsightsPanel } from './InsightsPanel';
import { DueList, EpicProgressList, WorkloadList, type WorkloadRow } from './InsightsLists';
import { StatusDistribution } from './StatusDistribution';
import { VelocityChart } from './VelocityChart';
import styles from './Insights.module.scss';

import type { WorkInsights } from '../../types/workTypes';

/** Look-ahead window for the "due soon" panel */
const DUE_SOON_DAYS = 7;
const MAX_DUE_ROWS = 8;

export const InsightsView = () => {
  const { projectId, openTask } = useWorkProjectContext();
  const insightsQuery = useWorkInsights(projectId);
  const {
    topLevelTasks,
    doneStatusIds,
    memberById,
    sprintsEnabled,
    isLoading: boardLoading,
  } = useWorkBoard(projectId);
  const insights = insightsQuery.data;

  const openWork = useMemo(
    () => topLevelTasks.filter((t) => !t.is_triage && !doneStatusIds.has(t.status_id)),
    [topLevelTasks, doneStatusIds],
  );

  const workload = useMemo<WorkloadRow[]>(() => {
    const rows = new Map<string, WorkloadRow>();
    for (const t of openWork) {
      const key = t.assignee_id ?? 'unassigned';
      const row = rows.get(key) ?? {
        member: t.assignee_id ? (memberById.get(t.assignee_id) ?? null) : null,
        open: 0,
        points: 0,
        byPriority: { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
      };
      row.open += 1;
      row.points += t.story_points ?? 0;
      row.byPriority[t.priority] += 1;
      rows.set(key, row);
    }
    return [...rows.values()].sort((a, b) => b.open - a.open);
  }, [openWork, memberById]);

  const dueTasks = useMemo(() => {
    const horizon = moment().startOf('day').add(DUE_SOON_DAYS, 'days').format('YYYY-MM-DD');
    return openWork
      .filter((t) => t.due_date && t.due_date <= horizon)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
      .slice(0, MAX_DUE_ROWS);
  }, [openWork]);

  if (insightsQuery.isLoading || boardLoading) return <WorkSkeleton rows={8} />;
  if (insightsQuery.isError || !insights) {
    return <WorkErrorState onRetry={() => void insightsQuery.refetch()} />;
  }

  if (insights.totalTasks === 0 && insights.triageCount === 0) {
    return (
      <WorkEmptyState
        icon={<BarChart3 size={32} />}
        title="No data yet"
        description="Charts fill in once the project has tasks and logged time."
      />
    );
  }

  const billablePct =
    insights.totalLoggedMinutes > 0
      ? Math.round((insights.billableMinutes / insights.totalLoggedMinutes) * 100)
      : 0;

  return (
    <div className={styles.view}>
      <dl className={styles.statRow}>
        <div>
          <dt>Tasks</dt>
          <dd>{formatNumber(insights.totalTasks)}</dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>
            {formatNumber(insights.completedTasks)}
            <span className={styles.statSub}>{insights.completionPct}%</span>
          </dd>
        </div>
        <div>
          <dt>Flagged</dt>
          <dd>{formatNumber(insights.flaggedCount)}</dd>
        </div>
        <div>
          <dt>In intake</dt>
          <dd>{formatNumber(insights.triageCount)}</dd>
        </div>
        <div>
          <dt>Time logged</dt>
          <dd>
            {formatMinutes(insights.totalLoggedMinutes)}
            {insights.totalLoggedMinutes > 0 && (
              <span className={styles.statSub}>{billablePct}% billable</span>
            )}
          </dd>
        </div>
      </dl>

      <div className={styles.grid}>
        <InsightsPanel title="Status distribution" description="Top-level tasks by workflow status">
          {insights.totalTasks > 0 ? (
            <StatusDistribution data={insights.byStatus} total={insights.totalTasks} />
          ) : (
            <WorkEmptyState title="No tasks" compact />
          )}
        </InsightsPanel>

        {sprintsEnabled && (
          <>
            <InsightsPanel
              title="Sprint burndown"
              description={burndownDescription(insights)}
              table={
                insights.burndown.length > 0 ? (
                  <ChartDataTable
                    caption="Sprint burndown"
                    headers={['Day', 'Ideal', 'Remaining']}
                    rows={insights.burndown.map((d) => [
                      formatShortDate(d.date),
                      d.ideal,
                      d.actual ?? '—',
                    ])}
                  />
                ) : undefined
              }
            >
              {insights.burndown.length > 0 ? (
                <BurndownChart data={insights.burndown} />
              ) : (
                <WorkEmptyState
                  title="No sprint to chart"
                  description="Start a sprint to see its burndown."
                  compact
                />
              )}
            </InsightsPanel>

            <InsightsPanel
              title="Velocity"
              description="Story points completed per finished sprint"
              table={
                insights.velocity.length > 0 ? (
                  <ChartDataTable
                    caption="Velocity"
                    headers={['Sprint', 'Points']}
                    rows={insights.velocity.map((v) => [v.name, v.points])}
                  />
                ) : undefined
              }
            >
              {insights.velocity.length > 0 ? (
                <VelocityChart data={insights.velocity} />
              ) : (
                <WorkEmptyState
                  title="No completed sprints"
                  description="Velocity appears after the first sprint is completed."
                  compact
                />
              )}
            </InsightsPanel>
          </>
        )}

        <InsightsPanel title="Epic progress" description="Done vs total tasks in each epic">
          {insights.epicRollups.length > 0 ? (
            <EpicProgressList epics={insights.epicRollups} onOpen={openTask} />
          ) : (
            <WorkEmptyState title="No epics yet" compact />
          )}
        </InsightsPanel>

        <InsightsPanel title="Workload" description="Open tasks per person, split by priority">
          {workload.length > 0 ? (
            <WorkloadList rows={workload} showPoints={sprintsEnabled} />
          ) : (
            <WorkEmptyState title="No open work" compact />
          )}
        </InsightsPanel>

        <InsightsPanel
          title="Due soon & overdue"
          description={`Open tasks due in the next ${DUE_SOON_DAYS} days`}
        >
          {dueTasks.length > 0 ? (
            <DueList tasks={dueTasks} memberById={memberById} onOpen={openTask} />
          ) : (
            <WorkEmptyState title="Nothing due this week" compact />
          )}
        </InsightsPanel>
      </div>
    </div>
  );
};

export default InsightsView;

/** Says which sprint is charted and since when its history has been recorded */
function burndownDescription(insights: WorkInsights): string {
  const sprint = insights.burndownSprint;
  if (!sprint) return 'Remaining points in the current sprint, recorded daily.';
  const finished = sprint.sprint_status === 'COMPLETED' ? ' (completed)' : '';
  const since = insights.burndownTrackedSince;
  const lateStart = since && sprint.start_date && since > sprint.start_date;
  return lateStart
    ? `${sprint.name}${finished} · remaining points recorded daily since ${formatShortDate(since)}`
    : `${sprint.name}${finished} · remaining points recorded daily`;
}
