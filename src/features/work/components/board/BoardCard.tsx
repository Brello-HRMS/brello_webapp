import { memo } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarDays, ListChecks } from 'lucide-react';

import { formatShortDate, getDueState } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { formatCustomValue } from '../../utils/customFields';
import { describeBlockers } from '../../utils/blockers';
import {
  BlockedMarker,
  FlagMarker,
  RepeatMarker,
  LabelChip,
  MemberAvatar,
  PriorityIcon,
  TaskTypeIcon,
} from '../shared/WorkBadges';

import styles from './Board.module.scss';

import type { WorkCustomField, WorkTask, WorkTeamMember } from '../../types/workTypes';

export interface BoardCardProps {
  task: WorkTask;
  containerId: string;
  assignee: WorkTeamMember | undefined;
  epic: WorkTask | undefined;
  isDone: boolean;
  subItems: { done: number; total: number } | undefined;
  cardFields: WorkCustomField[];
  /** Open tasks blocking this one */
  blockedBy?: WorkTask[];
  draggable: boolean;
  onOpen: (taskId: string) => void;
}

/** Visual card, shared by the sortable card and the drag overlay */
export const BoardCardContent = ({
  task,
  assignee,
  epic,
  isDone,
  subItems,
  cardFields,
  blockedBy,
}: Omit<BoardCardProps, 'containerId' | 'draggable' | 'onOpen'>) => {
  const dueState = getDueState(task.due_date, isDone);
  const fieldValues = cardFields
    .map((f) => ({ field: f, text: formatCustomValue(f, task.custom_values?.[f.key]) }))
    .filter((v) => v.text);

  return (
    <>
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

      <p className={cx(styles.cardTitle, isDone && styles.cardTitleDone)}>{task.title}</p>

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

      <div className={styles.cardFooter}>
        <TaskTypeIcon type={task.task_type} />
        <span className={cx(styles.cardKey, isDone && styles.cardKeyDone)}>{task.task_key}</span>
        {task.is_flagged && <FlagMarker />}
        {(task.recurrence || task.recurrence_source_id) && (
          <RepeatMarker isCopy={!task.recurrence} />
        )}
        {!isDone && blockedBy && blockedBy.length > 0 && (
          <BlockedMarker blockerKeys={describeBlockers(blockedBy)} />
        )}
        <span className={styles.cardSpacer} />
        {subItems && subItems.total > 0 && (
          <span
            className={cx(styles.cardMeta, subItems.done === subItems.total && styles.cardMetaDone)}
            title={`${subItems.done} of ${subItems.total} sub-items done`}
          >
            <ListChecks size={13} aria-hidden />
            {subItems.done}/{subItems.total}
          </span>
        )}
        {task.due_date && (
          <span
            className={cx(styles.cardMeta, styles[`due_${dueState}`])}
            title={`Due ${formatShortDate(task.due_date)}`}
          >
            <CalendarDays size={13} aria-hidden />
            {formatShortDate(task.due_date)}
          </span>
        )}
        <PriorityIcon priority={task.priority} />
        {task.story_points !== null && task.story_points !== undefined && (
          <span className={styles.points} title="Story points">
            {task.story_points}
          </span>
        )}
        <MemberAvatar member={assignee} size="sm" />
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
