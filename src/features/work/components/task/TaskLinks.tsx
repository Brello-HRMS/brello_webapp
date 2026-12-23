import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useAddWorkTaskLink,
  useDeleteWorkTaskLink,
  useWorkLinks,
} from '../../hooks/useWorkTaskDetail';
import { LINK_TYPE_META } from '../../utils/workMeta';
import { PickerMenu } from '../shared/PickerMenu';
import { StatusPill, TaskTypeIcon } from '../shared/WorkBadges';

import styles from './TaskDrawer.module.scss';

import type { WorkLinkType, WorkTask } from '../../types/workTypes';

interface TaskLinksProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
  onOpenTask: (taskId: string) => void;
  /** Start with the "link a task" form open (added from the drawer's "+ Add" menu) */
  autoAdd?: boolean;
}

const LINK_TYPES = Object.keys(LINK_TYPE_META) as WorkLinkType[];

export const TaskLinks = ({
  projectId,
  task,
  canEdit,
  onOpenTask,
  autoAdd = false,
}: TaskLinksProps) => {
  const { taskById, statusById, topLevelTasks } = useWorkBoard(projectId);
  const { data: links = [] } = useWorkLinks(projectId);
  const addLink = useAddWorkTaskLink(projectId);
  const deleteLink = useDeleteWorkTaskLink(projectId);
  const [isAdding, setIsAdding] = useState(autoAdd && canEdit);
  const [linkType, setLinkType] = useState<WorkLinkType>('BLOCKS');

  /** Links touching this task, phrased from this task's point of view */
  const related = useMemo(
    () =>
      links
        .filter((l) => l.source_task_id === task.id || l.target_task_id === task.id)
        .map((l) => {
          const outgoing = l.source_task_id === task.id;
          const otherId = outgoing ? l.target_task_id : l.source_task_id;
          const meta = LINK_TYPE_META[l.link_type];
          return {
            link: l,
            phrase: outgoing ? meta.label : meta.inverse,
            other: taskById.get(otherId),
          };
        }),
    [links, task.id, taskById],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, typeof related>();
    related.forEach((r) => map.set(r.phrase, [...(map.get(r.phrase) ?? []), r]));
    return map;
  }, [related]);

  const linkedIds = new Set(related.map((r) => r.other?.id));
  const candidates = topLevelTasks.filter((t) => t.id !== task.id && !linkedIds.has(t.id));

  if (!related.length && !canEdit) return null;

  return (
    <section className={styles.section} aria-labelledby="task-links-heading">
      <div className={styles.sectionHeader}>
        <h3 id="task-links-heading" className={styles.sectionTitle}>
          Linked tasks
        </h3>
      </div>

      {[...grouped.entries()].map(([phrase, items]) => (
        <div key={phrase} className={styles.linkGroup}>
          <span className={styles.linkPhrase}>{phrase}</span>
          <ul className={styles.subList}>
            {items.map(({ link, other }) => (
              <li key={link.id} className={styles.subItem}>
                {other ? (
                  <button
                    type="button"
                    className={styles.subItemMain}
                    onClick={() => onOpenTask(other.id)}
                  >
                    <TaskTypeIcon type={other.task_type} size={12} />
                    <span className={styles.subKey}>{other.task_key}</span>
                    <span className={styles.subTitle}>{other.title}</span>
                  </button>
                ) : (
                  <span className={styles.muted}>A task in another project</span>
                )}
                {other && <StatusPill status={statusById.get(other.status_id)} />}
                {canEdit && (
                  <button
                    type="button"
                    className={styles.iconButtonSm}
                    onClick={() => deleteLink.mutate(link.id)}
                    aria-label="Remove link"
                  >
                    <X size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}

      {canEdit &&
        (isAdding ? (
          <div className={styles.linkForm}>
            <PickerMenu
              value={linkType}
              options={LINK_TYPES.map((t) => ({ value: t, label: LINK_TYPE_META[t].label }))}
              onChange={(v) => setLinkType(v as WorkLinkType)}
              trigger={() => (
                <span className={styles.selectChip}>{LINK_TYPE_META[linkType].label}</span>
              )}
            />
            <PickerMenu
              value={null}
              searchable
              placeholder="Search by key or title…"
              emptyText="No other tasks"
              options={candidates.map((t) => ({
                value: t.id,
                label: `${t.task_key} ${t.title}`,
                icon: <TaskTypeIcon type={t.task_type} size={12} />,
              }))}
              onChange={(targetTaskId) =>
                addLink.mutate(
                  { taskId: task.id, targetTaskId, linkType },
                  { onSuccess: () => setIsAdding(false) },
                )
              }
              trigger={() => <span className={styles.selectChip}>Choose a task…</span>}
            />
            <button type="button" className={styles.textButton} onClick={() => setIsAdding(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className={styles.addLink} onClick={() => setIsAdding(true)}>
            <Plus size={14} aria-hidden /> Link a task
          </button>
        ))}
    </section>
  );
};
