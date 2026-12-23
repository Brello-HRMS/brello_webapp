import { memo, type CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Flag, Link2, ListChecks, MessageSquare } from 'lucide-react';

import { formatShortDate, getDueState } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { formatCustomValue } from '../../utils/customFields';
import { describeBlockers } from '../../utils/blockers';
import { PRIORITY_META } from '../../utils/workMeta';
import {
  BlockedMarker,
  FlagMarker,
  RepeatMarker,
  LabelChip,
  MemberAvatar,
  TaskTypeIcon,
} from '../shared/WorkBadges';

import styles from './Board.module.scss';

import type {
  WorkCustomField,
  WorkTask,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

export interface BoardCardProps {
  task: WorkTask;
  containerId: string;
  status: WorkWorkflowStatus | undefined;
  assignee: WorkTeamMember | undefined;
  epic: WorkTask | undefined;
  isDone: boolean;
  subItems: { done: number; total: number } | undefined;
  cardFields: WorkCustomField[];
  /** Open tasks blocking this one */
  blockedBy?: WorkTask[];
  /** Dependency and related links on this task */
  linkCount: number;
  draggable: boolean;
  onOpen: (taskId: string) => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Visual card, shared by the sortable card and the drag overlay */
export const BoardCardContent = ({
  task,
  status,
  assignee,
  epic,
  isDone,
  subItems,
  cardFields,
  blockedBy,
  linkCount,
}: Omit<BoardCardProps, 'containerId' | 'draggable' | 'onOpen'>) => {
  const dueState = getDueState(task.due_date, isDone);
  const priority = PRIORITY_META[task.priority];
  const comments = task.comment_count ?? 0;
  const fieldValues = cardFields
    .map((f) => ({ field: f, text: formatCustomValue(f, task.custom_values?.[f.key]) }))
    .filter((v) => v.text);
  const isBlocked = !isDone && !!blockedBy?.length;

  return (
    <>
      <div className={styles.cardTop}>
        {status && (
          <span
            className={styles.statusChip}
            style={{ '--chip-color': status.color } as CSSProperties}
          >
            <span className={styles.statusChipDot} />
            {status.name}
          </span>
        )}
        <span className={styles.cardMarkers}>
          {task.is_flagged && <FlagMarker />}
          {(task.recurrence || task.recurrence_source_id) && (
            <RepeatMarker isCopy={!task.recurrence} />
          )}
          {isBlocked && <BlockedMarker blockerKeys={describeBlockers(blockedBy!)} />}
        </span>
        <span className={cx(styles.cardKey, isDone && styles.cardKeyDone)}>
          <TaskTypeIcon type={task.task_type} size={12} />
          {task.task_key}
        </span>
      </div>

      <div className={styles.cardText}>
        <p className={cx(styles.cardTitle, isDone && styles.cardTitleDone)}>{task.title}</p>
        {task.description_preview && (
          <p className={styles.cardDescription}>{task.description_preview}</p>
        )}
      </div>

      {(task.labels?.length > 0 || epic) && (
        <div className={styles.cardTags}>
          {epic && (
            <span className={styles.epicTag} title={`Epic: ${epic.title}`}>
              {epic.title}
            </span>
          )}
          {task.labels.slice(0, 3).map((l) => (
            <LabelChip key={l} label={l} />
          ))}
          {task.labels.length > 3 && (
            <span className={styles.moreTags}>+{task.labels.length - 3}</span>
          )}
        </div>
      )}

      {fieldValues.length > 0 && (
        <dl className={styles.cardFields}>
          {fieldValues.map(({ field, text }) => (
            <div key={field.id}>
              <dt>{field.label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className={styles.cardRow}>
        <span className={styles.cardRowLabel}>Assignee</span>
        {assignee ? (
          <span className={styles.cardAssignee} title={assignee.name}>
            <MemberAvatar member={assignee} size="sm" />
          </span>
        ) : (
          <span className={styles.cardUnassigned}>Unassigned</span>
        )}
      </div>

      <div className={styles.cardRow}>
        <span
          className={cx(styles.cardDue, task.due_date && styles[`due_${dueState}`])}
          title={task.due_date ? `Due ${formatShortDate(task.due_date)}` : 'No due date'}
        >
          <Flag size={13} aria-hidden />
          {task.due_date ? formatShortDate(task.due_date) : 'No date'}
        </span>
        <span
          className={styles.priorityPill}
          style={{ color: priority.color, backgroundColor: priority.bg }}
        >
          {priority.label}
        </span>
      </div>

      <div className={styles.cardFooter}>
        <span className={styles.cardMeta} title={plural(comments, 'comment', 'comments')}>
          <MessageSquare size={13} aria-hidden />
          {plural(comments, 'Comment', 'Comments')}
        </span>
        <span className={styles.cardMeta} title={plural(linkCount, 'link', 'links')}>
          <Link2 size={13} aria-hidden />
          {plural(linkCount, 'Link', 'Links')}
        </span>
        {subItems && subItems.total > 0 && (
          <span
            className={cx(styles.cardMeta, subItems.done === subItems.total && styles.cardMetaDone)}
            title={`${subItems.done} of ${subItems.total} sub-items done`}
          >
            <ListChecks size={13} aria-hidden />
            {subItems.done}/{subItems.total}
          </span>
        )}
        {task.story_points !== null && task.story_points !== undefined && (
          <span className={styles.points} title="Story points">
            {task.story_points}
          </span>
        )}
      </div>
    </>
  );
};

const BoardCardComponent = (props: BoardCardProps) => {
  const { task, containerId, draggable, onOpen } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { containerId, type: 'card' },
    disabled: !draggable,
  });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx(styles.card, isDragging && styles.cardPlaceholder)}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task.id);
      }}
      aria-label={`${task.task_key}: ${task.title}`}
      {...attributes}
      {...listeners}
      tabIndex={0}
    >
      <BoardCardContent {...props} />
    </article>
  );
};

export const BoardCard = memo(BoardCardComponent);
