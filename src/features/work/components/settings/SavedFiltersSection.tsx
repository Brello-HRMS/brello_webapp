import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, ExternalLink, Lock, Trash2, Users } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useDeleteWorkFilter,
  useUpdateWorkFilter,
  useWorkFilters,
} from '../../hooks/useWorkProjectResources';
import { getAuthUser } from '../../../../utils/authUtils';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import {
  countActiveFilters,
  deserializeFilters,
  UNASSIGNED,
  type WorkTaskFilters,
} from '../../utils/taskFilters';
import { PRIORITY_META, TASK_TYPE_META } from '../../utils/workMeta';
import { cx } from '../../utils/cx';

import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkSavedFilter, WorkTeamMember } from '../../types/workTypes';

const describeFilters = (
  filters: WorkTaskFilters,
  memberById: Map<string, WorkTeamMember>,
): string => {
  const parts: string[] = [];
  if (filters.text.trim()) parts.push(`Text: “${filters.text.trim()}”`);
  if (filters.assignees.length) {
    const names = filters.assignees.map((id) =>
      id === UNASSIGNED ? 'Unassigned' : (memberById.get(id)?.name ?? 'Unknown'),
    );
    parts.push(
      names.length <= 2 ? `Assignee: ${names.join(', ')}` : `Assignee: ${names.length} people`,
    );
  }
  if (filters.priorities.length) {
    parts.push(
      `Priority: ${filters.priorities.map((p) => PRIORITY_META[p]?.label ?? p).join(', ')}`,
    );
  }
  if (filters.types.length) {
    parts.push(`Type: ${filters.types.map((t) => TASK_TYPE_META[t]?.label ?? t).join(', ')}`);
  }
  if (filters.labels.length) parts.push(`Label: ${filters.labels.join(', ')}`);
  if (filters.flaggedOnly) parts.push('Flagged only');
  if (filters.hideDone) parts.push('Hide done');
  return parts.join(' · ');
};

export const SavedFiltersSection = ({ projectId }: { projectId: string }) => {
  const { memberById } = useWorkBoard(projectId);
  const { data: filters = [], isLoading, isError, refetch } = useWorkFilters(projectId);
  const { canDelete } = useWorkPermissions();
  const deleteFilter = useDeleteWorkFilter(projectId);
  const updateFilter = useUpdateWorkFilter(projectId);
  const currentUserId = getAuthUser()?.id;
  const [toDelete, setToDelete] = useState<WorkSavedFilter | null>(null);

  return (
    <section aria-labelledby="settings-filters-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-filters-title" className={styles.sectionTitle}>
            Saved filters
          </h2>
          <p className={styles.sectionHint}>
            Save a filter from the filter bar on the Board, List, Backlog or Timeline views. Private
            filters are only visible to you; shared filters appear for everyone in the project.
          </p>
        </div>
      </header>

      {isLoading ? (
        <WorkSkeleton rows={3} />
      ) : isError ? (
        <WorkErrorState onRetry={() => void refetch()} />
      ) : filters.length === 0 ? (
        <WorkEmptyState
          icon={<Bookmark size={28} />}
          title="No saved filters"
          description="Set filters on any task view, then choose Saved filters → Save current filters."
        />
      ) : (
        <ul className={styles.ruleList}>
          {filters.map((filter) => {
            const parsed = deserializeFilters(filter.query);
            const description = countActiveFilters(parsed)
              ? describeFilters(parsed, memberById)
              : 'No conditions';
            const isOwner = filter.owner_id === currentUserId;
            const ownerName = memberById.get(filter.owner_id)?.name;
            return (
              <li key={filter.id} className={styles.ruleItem}>
                <Bookmark size={16} className={styles.ruleIcon} aria-hidden />
                <div className={styles.ruleBody}>
                  <div className={styles.ruleTitleRow}>
                    <span className={styles.strong}>{filter.name}</span>
                    <span className={styles.filterScope}>
                      {filter.is_shared ? (
                        <>
                          <Users size={12} aria-hidden />
                          {isOwner ? 'Shared' : `Shared by ${ownerName ?? 'a teammate'}`}
                        </>
                      ) : (
                        <>
                          <Lock size={12} aria-hidden />
                          Only you
                        </>
                      )}
                    </span>
                  </div>
                  <p className={styles.ruleSentence}>{description}</p>
                </div>
                <Link
                  to={`/work/${projectId}/list?${filter.query}`}
                  className={styles.secondaryButton}
                  aria-label={`Open ${filter.name} in list view`}
                >
                  <ExternalLink size={14} aria-hidden />
                  Open
                </Link>
                {isOwner && (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={updateFilter.isPending}
                    onClick={() =>
                      updateFilter.mutate({ filterId: filter.id, is_shared: !filter.is_shared })
                    }
                  >
                    {filter.is_shared ? 'Make private' : 'Share'}
                  </button>
                )}
                {canDelete && isOwner && (
                  <button
                    type="button"
                    className={cx(styles.iconButton, styles.iconButtonDanger)}
                    onClick={() => setToDelete(filter)}
                    aria-label={`Delete saved filter ${filter.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={!!toDelete}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description={
          toDelete?.is_shared
            ? "This removes the saved filter for everyone in the project. Tasks aren't affected."
            : "This removes your saved filter. Tasks aren't affected."
        }
        isLoading={deleteFilter.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && deleteFilter.mutate(toDelete.id, { onSettled: () => setToDelete(null) })
        }
      />
    </section>
  );
};
