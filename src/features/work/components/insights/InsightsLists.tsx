import { AlertTriangle, CalendarClock } from 'lucide-react';
import moment from 'moment';

import { formatShortDate } from '../../utils/workFormat';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { MemberAvatar, PriorityIcon, ProgressBar, TaskTypeIcon } from '../shared/WorkBadges';

import styles from './Insights.module.scss';

import type {
  WorkInsights,
  WorkTask,
  WorkTaskPriority,
  WorkTeamMember,
} from '../../types/workTypes';

// ─── Epic progress ───────────────────────────────────────────────────────────

export const EpicProgressList = ({
  epics,
  onOpen,
}: {
  epics: WorkInsights['epicRollups'];
  onOpen: (taskId: string) => void;
}) => (
  <ul className={styles.rowList}>
    {epics.map((e) => (
      <li key={e.epic_id}>
        <button type="button" className={styles.rowButton} onClick={() => onOpen(e.epic_id)}>
          <TaskTypeIcon type="EPIC" size={12} />
          <span className={styles.rowKey}>{e.task_key}</span>
          <span className={styles.rowTitle}>{e.title}</span>
          <span className={styles.rowProgress}>
            <ProgressBar done={e.done} total={e.total} />
          </span>
          <span className={styles.rowPct}>{e.pct}%</span>
        </button>
      </li>
    ))}
  </ul>
);

// ─── Workload ────────────────────────────────────────────────────────────────

export interface WorkloadRow {
  member: WorkTeamMember | null;
  open: number;
  points: number;
  byPriority: Partial<Record<WorkTaskPriority, number>>;
}

export const WorkloadList = ({
  rows,
  showPoints = true,
}: {
  rows: WorkloadRow[];
  /** Story points (Sprints mode only) */
  showPoints?: boolean;
}) => {
  const schema = useWorkSchema();
  const order = schema.priorityOrder;
  const meta = schema.priorityMeta;
  const maxOpen = Math.max(1, ...rows.map((r) => r.open));
  return (
    <>
      <ul className={styles.legend} aria-label="Priority legend">
        {order.map((p) => (
          <li key={p}>
            <PriorityIcon priority={p} size={14} />
            {meta(p).label}
          </li>
        ))}
      </ul>
      <ul className={styles.rowList}>
        {rows.map((row) => (
          <li key={row.member?.id ?? 'unassigned'} className={styles.workloadRow}>
            <span className={styles.workloadName}>
              <MemberAvatar member={row.member} size="sm" withName />
            </span>
            <span
              className={styles.workloadBar}
              style={{ width: `${(row.open / maxOpen) * 100}%` }}
              role="img"
              aria-label={order
                .filter((p) => row.byPriority[p])
                .map((p) => `${row.byPriority[p]} ${meta(p).label.toLowerCase()}`)
                .join(', ')}
            >
              {order
                .filter((p) => (row.byPriority[p] ?? 0) > 0)
                .map((p) => (
                  <span
                    key={p}
                    className={styles.segment}
                    style={{ flexGrow: row.byPriority[p], backgroundColor: meta(p).color }}
                    title={`${meta(p).label}: ${row.byPriority[p]}`}
                  />
                ))}
            </span>
            <span className={styles.workloadNumbers}>
              <b>{row.open}</b> open{showPoints && ` · ${row.points} pts`}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
};

// ─── Due soon / overdue ──────────────────────────────────────────────────────

export const DueList = ({
  tasks,
  memberById,
  onOpen,
}: {
  tasks: WorkTask[];
  memberById: Map<string, WorkTeamMember>;
  onOpen: (taskId: string) => void;
}) => {
  const today = moment().startOf('day');
  return (
    <ul className={styles.rowList}>
      {tasks.map((t) => {
        const diff = moment(t.due_date).startOf('day').diff(today, 'days');
        const overdue = diff < 0;
        const whenText = overdue
          ? `${Math.abs(diff)}d overdue`
          : diff === 0
            ? 'Due today'
            : `In ${diff}d`;
        return (
          <li key={t.id}>
            <button type="button" className={styles.rowButton} onClick={() => onOpen(t.id)}>
              <TaskTypeIcon type={t.task_type} size={12} />
              <span className={styles.rowKey}>{t.task_key}</span>
              <span className={styles.rowTitle}>{t.title}</span>
              <MemberAvatar member={memberById.get(t.assignee_id ?? '')} size="xs" />
              <span className={overdue ? styles.dueOverdue : styles.dueSoon}>
                {overdue ? (
                  <AlertTriangle size={12} aria-hidden />
                ) : (
                  <CalendarClock size={12} aria-hidden />
                )}
                {whenText}
                <span className={styles.dueDate}>{formatShortDate(t.due_date)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
};
