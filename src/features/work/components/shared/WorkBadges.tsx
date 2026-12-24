import { Ban, Flag, Repeat, Tag } from 'lucide-react';

import { cx } from '../../utils/cx';
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { avatarColorFor, initialsFor } from '../../utils/workMeta';

import styles from './WorkShared.module.scss';

import type {
  WorkTaskPriority,
  WorkTaskType,
  WorkTeamMember,
  WorkWorkflowStatus,
} from '../../types/workTypes';

// ─── Task type ───────────────────────────────────────────────────────────────

interface TaskTypeIconProps {
  type: WorkTaskType;
  size?: number;
  withLabel?: boolean;
}

export const TaskTypeIcon = ({ type, size = 14, withLabel = false }: TaskTypeIconProps) => {
  const meta = useWorkSchema().typeMeta(type);
  const Icon = meta.icon;
  return (
    <span className={styles.typeIcon} title={meta.label}>
      <span
        className={styles.typeIconBox}
        style={{ backgroundColor: meta.color, width: size + 4, height: size + 4 }}
      >
        <Icon size={size - 2} color="#fff" strokeWidth={2.5} aria-hidden />
      </span>
      {withLabel && <span className={styles.typeLabel}>{meta.label}</span>}
    </span>
  );
};

// ─── Priority ────────────────────────────────────────────────────────────────

interface PriorityIconProps {
  priority: WorkTaskPriority;
  withLabel?: boolean;
  size?: number;
}

export const PriorityIcon = ({ priority, withLabel = false, size = 16 }: PriorityIconProps) => {
  const meta = useWorkSchema().priorityMeta(priority);
  const Icon = meta.icon;
  return (
    <span className={styles.priority} title={`${meta.label} priority`}>
      <Icon size={size} color={meta.color} strokeWidth={2.5} aria-hidden />
      {withLabel && <span>{meta.label}</span>}
    </span>
  );
};

// ─── Avatar ──────────────────────────────────────────────────────────────────

interface MemberAvatarProps {
  member: WorkTeamMember | null | undefined;
  size?: 'xs' | 'sm' | 'md';
  withName?: boolean;
}

export const MemberAvatar = ({ member, size = 'sm', withName = false }: MemberAvatarProps) => {
  if (!member) {
    return (
      <span className={styles.avatarRow}>
        <span
          className={cx(styles.avatar, styles[`avatar_${size}`], styles.avatarEmpty)}
          title="Unassigned"
          aria-label="Unassigned"
        />
        {withName && <span className={styles.mutedText}>Unassigned</span>}
      </span>
    );
  }
  return (
    <span className={styles.avatarRow}>
      <span
        className={cx(styles.avatar, styles[`avatar_${size}`])}
        style={{ backgroundColor: avatarColorFor(member.id) }}
        title={member.name}
        aria-label={member.name}
      >
        {initialsFor(member.name)}
      </span>
      {withName && <span className={styles.avatarName}>{member.name}</span>}
    </span>
  );
};

// ─── Status ──────────────────────────────────────────────────────────────────

interface StatusPillProps {
  status: WorkWorkflowStatus | undefined;
  size?: 'sm' | 'md';
}

export const StatusPill = ({ status, size = 'sm' }: StatusPillProps) => {
  if (!status) return <span className={styles.mutedText}>—</span>;
  return (
    <span
      className={cx(styles.statusPill, size === 'md' && styles.statusPillMd)}
      style={{ color: status.color, backgroundColor: `${status.color}1a` }}
    >
      <span className={styles.statusDot} style={{ backgroundColor: status.color }} />
      {status.name}
    </span>
  );
};

// ─── Labels ──────────────────────────────────────────────────────────────────

export const LabelChip = ({ label, onRemove }: { label: string; onRemove?: () => void }) => (
  <span className={styles.labelChip}>
    <Tag size={10} aria-hidden />
    {label}
    {onRemove && (
      <button
        type="button"
        className={styles.labelRemove}
        onClick={onRemove}
        aria-label={`Remove label ${label}`}
      >
        ×
      </button>
    )}
  </span>
);

export const FlagMarker = () => (
  <span className={styles.flag} title="Flagged">
    <Flag size={12} fill="currentColor" aria-hidden />
  </span>
);

/** Shown while open tasks still block this one */
export const BlockedMarker = ({ blockerKeys }: { blockerKeys: string }) => (
  <span className={styles.blocked} title={`Blocked by ${blockerKeys}`}>
    <Ban size={11} aria-hidden />
    Blocked
  </span>
);

/** Shown on a task that repeats, or on a copy created from one */
export const RepeatMarker = ({ isCopy = false }: { isCopy?: boolean }) => (
  <span
    className={styles.repeat}
    title={isCopy ? 'Created from a repeating task' : 'Repeating task'}
    aria-label={isCopy ? 'Created from a repeating task' : 'Repeating task'}
  >
    <Repeat size={12} aria-hidden />
  </span>
);

// ─── Progress ────────────────────────────────────────────────────────────────

interface ProgressBarProps {
  done: number;
  total: number;
  color?: string;
  showLabel?: boolean;
}

export const ProgressBar = ({
  done,
  total,
  color = '#10b981',
  showLabel = true,
}: ProgressBarProps) => {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <span className={styles.progress}>
      <span className={styles.progressTrack}>
        <span
          className={styles.progressFill}
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </span>
      {showLabel && (
        <span className={styles.progressLabel}>
          {done}/{total}
        </span>
      )}
    </span>
  );
};
