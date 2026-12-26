import { memo, type ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarDays, Link2, ListChecks, MessageSquare } from 'lucide-react';

import { formatShortDate, getDueState } from '../../utils/workFormat';
import { cx } from '../../utils/cx';
import { formatCustomValue } from '../../utils/customFields';
import { describeBlockers } from '../../utils/blockers';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import {
  BlockedMarker,
  FlagMarker,
  RepeatMarker,
  LabelChip,
  MemberAvatar,
  PriorityIcon,
  TaskTypeIcon,
} from '../shared/WorkBadges';
import { PickerMenu, type PickerOption } from '../shared/PickerMenu';

import styles from './Board.module.scss';

import type { CardFieldId } from './cardFields';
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
  /** Dependency and related links on this task */
  linkCount: number;
  /** Opt-in extras chosen under "Card fields" */
  show: ReadonlySet<CardFieldId>;
  draggable: boolean;
  onOpen: (taskId: string) => void;
  /** People to pick from when the avatar is clicked; needs `onAssign` */
  assigneeOptions: PickerOption[];
  onAssign?: (taskId: string, assigneeId: string | null) => void;
}

/** Picker value for "nobody" */
export const NO_ASSIGNEE = 'none';

interface BoardCardContentProps extends Omit<
  BoardCardProps,
  'containerId' | 'draggable' | 'onOpen' | 'assigneeOptions' | 'onAssign'
> {
  /** Replaces the plain avatar, e.g. with a picker */
  assigneeSlot?: ReactNode;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Visual card, shared by the sortable card and the drag overlay */
export const BoardCardContent = ({
  task,
  assignee,
  epic,
  isDone,
  subItems,
  cardFields,
  blockedBy,
  linkCount,
  show,
  assigneeSlot,
}: BoardCardContentProps) => {
  const dueState = getDueState(task.due_date, isDone);
  const priority = useWorkSchema().priorityMeta(task.priority);
  const comments = task.comment_count ?? 0;
  const fieldValues = (show.has('fields') ? cardFields : [])
    .map((f) => ({ field: f, text: formatCustomValue(f, task.custom_values?.[f.key]) }))
    .filter((v) => v.text);
  const isBlocked = !isDone && !!blockedBy?.length;
  const hasPoints =
    show.has('points') && task.story_points !== null && task.story_points !== undefined;
  const showCounts = show.has('counts');
  const showTags = show.has('tags') && (task.labels?.length > 0 || !!epic);

  return (
    <>
      <div className={styles.cardText}>
        {show.has('key') && (
          <span className={cx(styles.cardKey, isDone && styles.cardKeyDone)}>
            <TaskTypeIcon type={task.task_type} size={12} />
            {task.task_key}
          </span>
        )}
        <p className={cx(styles.cardTitle, isDone && styles.cardTitleDone)}>{task.title}</p>
        {show.has('description') && task.description_preview && (
          <p className={styles.cardDescription}>{task.description_preview}</p>
        )}
      </div>

      {showTags && (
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

      <div className={styles.cardMetaRow}>
        <span className={styles.cardPriority} title={`${priority.label} priority`}>
          <PriorityIcon priority={task.priority} size={13} />
        </span>
        {task.due_date && (
          <span
            className={cx(styles.cardDue, styles[`due_${dueState}`])}
            title={`Due ${formatShortDate(task.due_date)}`}
          >
            <CalendarDays size={12} aria-hidden />
            {formatShortDate(task.due_date)}
          </span>
        )}
        {(task.is_flagged || isBlocked || task.recurrence || task.recurrence_source_id) && (
          <span className={styles.cardMarkers}>
            {task.is_flagged && <FlagMarker />}
            {isBlocked && <BlockedMarker blockerKeys={describeBlockers(blockedBy!)} />}
            {(task.recurrence || task.recurrence_source_id) && (
              <RepeatMarker isCopy={!task.recurrence} />
            )}
          </span>
        )}
        {showCounts && comments > 0 && (
          <span className={styles.cardMeta} title={plural(comments, 'comment', 'comments')}>
            <MessageSquare size={12} aria-hidden />
            {comments}
          </span>
        )}
        {showCounts && linkCount > 0 && (
          <span className={styles.cardMeta} title={plural(linkCount, 'link', 'links')}>
            <Link2 size={12} aria-hidden />
            {linkCount}
          </span>
        )}
        {showCounts && subItems && subItems.total > 0 && (
          <span
            className={cx(styles.cardMeta, subItems.done === subItems.total && styles.cardMetaDone)}
            title={`${subItems.done} of ${subItems.total} sub-items done`}
          >
            <ListChecks size={12} aria-hidden />
            {subItems.done}/{subItems.total}
          </span>
        )}
        {hasPoints && (
          <span className={styles.points} title="Story points">
            {task.story_points}
          </span>
        )}
        <span className={styles.cardAssignee}>
          {assigneeSlot ?? <MemberAvatar member={assignee ?? null} size="sm" />}
        </span>
      </div>
    </>
  );
};

const BoardCardComponent = (props: BoardCardProps) => {
  const { task, containerId, draggable, onOpen, assignee, assigneeOptions, onAssign } = props;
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
        // Enter inside the assignee picker belongs to the picker
        if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(task.id);
      }}
      aria-label={`${task.task_key}: ${task.title}`}
      {...attributes}
      {...listeners}
      tabIndex={0}
    >
      <BoardCardContent
        {...props}
        assigneeSlot={
          onAssign && (
            <PickerMenu
              floating
              searchable
              align="right"
              placeholder="Find a person"
              ariaLabel={`Assignee of ${task.task_key}: ${assignee?.name ?? 'nobody'}`}
              value={task.assignee_id ?? NO_ASSIGNEE}
              options={assigneeOptions}
              onChange={(id) => onAssign(task.id, id === NO_ASSIGNEE ? null : id)}
              className={styles.assigneePicker}
              trigger={() => <MemberAvatar member={assignee ?? null} size="sm" />}
            />
          )
        }
      />
    </article>
  );
};

export const BoardCard = memo(BoardCardComponent);
