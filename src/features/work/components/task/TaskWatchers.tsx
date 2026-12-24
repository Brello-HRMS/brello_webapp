import { useMemo } from 'react';
import { Eye, EyeOff, UserPlus } from 'lucide-react';

import { getAuthUser } from '../../../../utils/authUtils';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useTaskWatchers } from '../../hooks/useWorkWatchersTemplates';
import { PickerMenu } from '../shared/PickerMenu';
import { MemberAvatar } from '../shared/WorkBadges';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskWatchersProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
}

const MAX_AVATARS = 5;

/**
 * Watchers get the same updates as the assignee and reporter. Anyone who can
 * see the task can watch it; adding or removing other people needs edit rights.
 */
export const TaskWatchers = ({ projectId, task, canEdit }: TaskWatchersProps) => {
  const { board, memberById } = useWorkBoard(projectId);
  const watchers = useTaskWatchers(task.id, projectId);
  const me = getAuthUser()?.id;
  const watcherIds = useMemo(() => task.watcher_ids ?? [], [task.watcher_ids]);
  const isWatching = !!me && watcherIds.includes(me);
  const members = board?.teamMembers ?? [];

  function handlePick(next: string[]) {
    const added = next.find((id) => !watcherIds.includes(id));
    const removed = watcherIds.find((id) => !next.includes(id));
    if (added) watchers.mutate({ kind: 'add', userId: added });
    else if (removed) watchers.mutate({ kind: 'remove', userId: removed });
  }

  const shown = watcherIds.slice(0, MAX_AVATARS);
  const extra = watcherIds.length - shown.length;

  return (
    <div className={styles.detailsCard}>
      <div className={styles.watchHeader}>
        <h3 className={styles.detailsTitle}>
          Watchers{watcherIds.length > 0 ? ` · ${watcherIds.length}` : ''}
        </h3>
        <button
          type="button"
          className={styles.watchToggle}
          disabled={watchers.isPending}
          aria-pressed={isWatching}
          onClick={() => watchers.mutate({ kind: isWatching ? 'unwatch' : 'watch' })}
        >
          {isWatching ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
          {isWatching ? 'Stop watching' : 'Watch'}
        </button>
      </div>

      <div className={styles.watchRow}>
        {watcherIds.length === 0 ? (
          <span className={styles.placeholder}>No one is watching this task</span>
        ) : (
          <span className={styles.watchAvatars}>
            {shown.map((id) => (
              <MemberAvatar key={id} member={memberById.get(id) ?? null} size="sm" />
            ))}
            {extra > 0 && <span className={styles.watchMore}>+{extra}</span>}
          </span>
        )}

        {canEdit && (
          <PickerMenu
            multiple
            value={watcherIds}
            align="right"
            searchable
            placeholder="Search people…"
            ariaLabel="Manage watchers"
            disabled={watchers.isPending}
            options={members.map((m) => ({
              value: m.id,
              label: m.name,
              hint: m.email,
              icon: <MemberAvatar member={m} size="xs" />,
            }))}
            onChange={handlePick}
            trigger={() => (
              <span className={styles.valueButton} title="Add or remove watchers">
                <UserPlus size={14} aria-hidden /> Manage
              </span>
            )}
          />
        )}
      </div>
    </div>
  );
};
