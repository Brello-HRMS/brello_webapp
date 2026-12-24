import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';

import { useMyFocus } from '../../hooks/useWorkProjects';
import { WorkSchemaProvider } from '../shared/WorkSchemaProvider';
import { formatShortDate, getDueState, type DueState } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { FlagMarker, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import styles from './WorkHome.module.scss';

import type { WorkProjectSummary, WorkTask } from '../../types/workTypes';

interface MyWorkListProps {
  projects: WorkProjectSummary[];
}

const GROUPS: Array<{ id: DueState | 'none'; label: string }> = [
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Due today' },
  { id: 'soon', label: 'Next few days' },
  { id: 'later', label: 'Later' },
  { id: 'none', label: 'No due date' },
];

/** Max rows per group before "show in project" takes over */
const MAX_PER_GROUP = 8;

export const MyWorkList = ({ projects }: MyWorkListProps) => {
  const { data: tasks = [], isLoading, isError, refetch } = useMyFocus();
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  // my-focus does not expose status categories, so done-ness comes from the resolution field
  const grouped = useMemo(() => {
    const map = new Map<string, WorkTask[]>();
    tasks
      .filter((t) => !t.is_triage && !t.resolution)
      .forEach((t) => {
        const state = getDueState(t.due_date, false);
        const list = map.get(state) ?? [];
        list.push(t);
        map.set(state, list);
      });
    return map;
  }, [tasks]);

  if (isLoading) return <WorkSkeleton rows={5} />;
  if (isError) return <WorkErrorState onRetry={() => void refetch()} />;

  const total = [...grouped.values()].reduce((n, list) => n + list.length, 0);
  if (total === 0) {
    return (
      <WorkEmptyState
        compact
        icon={<CheckCircle2 size={28} />}
        title="Nothing assigned to you"
        description="Work assigned to you across all projects shows up here, sorted by due date."
      />
    );
  }

  return (
    <div className={styles.myWork}>
      {GROUPS.map(({ id, label }) => {
        const list = grouped.get(id) ?? [];
        if (!list.length) return null;
        return (
          <section key={id} className={styles.myWorkGroup}>
            <h3 className={cx(styles.myWorkGroupTitle, id === 'overdue' && styles.overdueText)}>
              {label} <span>{list.length}</span>
            </h3>
            <ul>
              {list.slice(0, MAX_PER_GROUP).map((task) => {
                const project = projectById.get(task.project_id);
                return (
                  <WorkSchemaProvider key={task.id} project={project}>
                    <li>
                      <Link
                        to={`/work/${task.project_id}/board?task=${task.id}`}
                        className={styles.myWorkRow}
                      >
                        <TaskTypeIcon type={task.task_type} />
                        <span className={styles.taskKey}>{task.task_key}</span>
                        <span className={styles.myWorkTitle}>{task.title}</span>
                        {task.is_flagged && <FlagMarker />}
                        {project && (
                          <span className={styles.projectChip}>
                            <span style={{ backgroundColor: project.color }} />
                            {project.name}
                          </span>
                        )}
                        <PriorityIcon priority={task.priority} />
                        <span
                          className={cx(
                            styles.myWorkDue,
                            id === 'overdue' && styles.overdueText,
                            id === 'today' && styles.todayText,
                          )}
                        >
                          {formatShortDate(task.due_date)}
                        </span>
                      </Link>
                    </li>
                  </WorkSchemaProvider>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
};
