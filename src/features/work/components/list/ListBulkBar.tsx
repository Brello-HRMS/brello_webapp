import { useState } from 'react';
import { Trash2, X } from 'lucide-react';

import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { PickerMenu } from '../shared/PickerMenu';
import { MemberAvatar, PriorityIcon } from '../shared/WorkBadges';

import styles from './List.module.scss';

import type { WorkSprint, WorkTeamMember, WorkWorkflowStatus } from '../../types/workTypes';

interface ListBulkBarProps {
  count: number;
  statuses: WorkWorkflowStatus[];
  members: WorkTeamMember[];
  sprints: WorkSprint[];
  canDelete: boolean;
  isWorking: boolean;
  onStatus: (statusId: string) => void;
  onAssignee: (assigneeId: string | null) => void;
  onPriority: (priority: string) => void;
  onSprint: (sprintId: string | null) => void;
  /** Sprint picker (Sprints mode only) */
  showSprint?: boolean;
  onDelete: () => void;
  onClear: () => void;
}

const BACKLOG = '__backlog__';
const UNASSIGN = '__unassign__';

export const ListBulkBar = ({
  count,
  statuses,
  members,
  sprints,
  canDelete,
  isWorking,
  onStatus,
  onAssignee,
  onPriority,
  onSprint,
  showSprint = true,
  onDelete,
  onClear,
}: ListBulkBarProps) => {
  const schema = useWorkSchema();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className={styles.bulkBar} role="toolbar" aria-label="Bulk actions">
      <span className={styles.bulkCount}>
        {count} selected{isWorking ? ' · updating…' : ''}
      </span>

      <PickerMenu
        value={null}
        options={statuses.map((s) => ({
          value: s.id,
          label: s.name,
          icon: <span className={styles.dot} style={{ backgroundColor: s.color }} />,
        }))}
        onChange={onStatus}
        trigger={() => <span className={styles.bulkButton}>Status</span>}
      />
      <PickerMenu
        value={null}
        searchable
        options={[
          { value: UNASSIGN, label: 'Unassigned', icon: <MemberAvatar member={null} size="xs" /> },
          ...members.map((m) => ({
            value: m.id,
            label: m.name,
            icon: <MemberAvatar member={m} size="xs" />,
          })),
        ]}
        onChange={(v) => onAssignee(v === UNASSIGN ? null : v)}
        trigger={() => <span className={styles.bulkButton}>Assignee</span>}
      />
      <PickerMenu
        value={null}
        options={schema.priorityOrder.map((p) => ({
          value: p,
          label: schema.priorityMeta(p).label,
          icon: <PriorityIcon priority={p} />,
        }))}
        onChange={onPriority}
        trigger={() => <span className={styles.bulkButton}>Priority</span>}
      />
      {showSprint && (
        <PickerMenu
          value={null}
          options={[
            { value: BACKLOG, label: 'Backlog' },
            ...sprints
              .filter((s) => s.sprint_status !== 'COMPLETED')
              .map((s) => ({ value: s.id, label: s.name })),
          ]}
          onChange={(v) => onSprint(v === BACKLOG ? null : v)}
          trigger={() => <span className={styles.bulkButton}>Sprint</span>}
        />
      )}
      {canDelete && (
        <button
          type="button"
          className={`${styles.bulkButton} ${styles.bulkDanger}`}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 size={14} aria-hidden />
          Delete
        </button>
      )}

      <button
        type="button"
        className={styles.bulkClose}
        onClick={onClear}
        aria-label="Clear selection"
      >
        <X size={16} />
      </button>

      <WarningModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${count} ${count === 1 ? 'task' : 'tasks'}?`}
        description="Deleted tasks disappear from boards, lists and reports. This cannot be undone from here."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={() => {
          setConfirmDelete(false);
          onDelete();
        }}
      />
    </div>
  );
};
