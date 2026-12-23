import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRightLeft, GripVertical } from 'lucide-react';

import { cx } from '../../utils/cx';
import {
  FlagMarker,
  LabelChip,
  MemberAvatar,
  PriorityIcon,
  StatusPill,
  TaskTypeIcon,
} from '../shared/WorkBadges';
import { PickerMenu, type PickerOption } from '../shared/PickerMenu';

import styles from './Backlog.module.scss';

import type { ReactNode } from 'react';
import type { WorkTask, WorkTeamMember, WorkWorkflowStatus } from '../../types/workTypes';

export interface BacklogRowData {
  task: WorkTask;
  status: WorkWorkflowStatus | undefined;
  assignee: WorkTeamMember | undefined;
  epicTitle: string | undefined;
  isDone: boolean;
}

interface BacklogRowContentProps extends BacklogRowData {
  moveOptions?: PickerOption[];
  onMove?: (sectionId: string) => void;
  onOpen?: () => void;
  dragHandle?: ReactNode;
  isOverlay?: boolean;
}

/** Visual row, shared by the sortable row and the drag overlay */
export const BacklogRowContent = ({
  task,
  status,
  assignee,
  epicTitle,
  isDone,
  moveOptions,
  onMove,
  onOpen,
  dragHandle,
  isOverlay = false,
}: BacklogRowContentProps) => (
  <div className={cx(styles.row, isOverlay && styles.rowOverlay, isDone && styles.rowDone)}>
    {dragHandle ?? <span className={styles.handleSpacer} />}
    <TaskTypeIcon type={task.task_type} />
    <button type="button" className={styles.rowMain} onClick={onOpen}>
      <span className={styles.rowKey}>{task.task_key}</span>
      <span className={styles.rowTitle}>{task.title}</span>
    </button>
    {task.is_flagged && <FlagMarker />}
    {epicTitle && (
      <span className={styles.epicChip} title={`Epic: ${epicTitle}`}>
        {epicTitle}
      </span>
    )}
    <span className={styles.rowLabels}>
      {(task.labels ?? []).slice(0, 2).map((l) => (
        <LabelChip key={l} label={l} />
      ))}
    </span>
    <span className={styles.rowStatus}>
      <StatusPill status={status} />
    </span>
    <PriorityIcon priority={task.priority} />
    <span className={styles.points} title="Story points">
      {task.story_points ?? '–'}
    </span>
    <MemberAvatar member={assignee ?? null} size="sm" />
    {moveOptions && onMove ? (
      // Stop pointer events so opening the menu never starts a drag
      <span className={styles.rowMove} onPointerDown={(e) => e.stopPropagation()}>
        <PickerMenu
          value={task.sprint_id ?? 'backlog'}
          options={moveOptions}
          align="right"
          onChange={onMove}
          ariaLabel={`Move ${task.task_key}`}
          trigger={() => (
            <span className={styles.iconButton} title="Move to…">
              <ArrowRightLeft size={14} aria-hidden />
            </span>
          )}
        />
      </span>
    ) : (
      <span className={styles.rowMoveSpacer} />
    )}
  </div>
);

interface SortableBacklogRowProps extends BacklogRowData {
  canEdit: boolean;
  moveOptions: PickerOption[];
  onMove: (sectionId: string) => void;
  onOpen: () => void;
}

export const SortableBacklogRow = ({ canEdit, ...props }: SortableBacklogRowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.task.id,
    disabled: !canEdit,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(isDragging && styles.rowDragging)}
    >
      <BacklogRowContent
        {...props}
        moveOptions={canEdit ? props.moveOptions : undefined}
        dragHandle={
          canEdit ? (
            <button
              type="button"
              className={styles.handle}
              aria-label={`Drag ${props.task.task_key}`}
              {...attributes}
              {...listeners}
            >
              <GripVertical size={14} aria-hidden />
            </button>
          ) : undefined
        }
      />
    </div>
  );
};
