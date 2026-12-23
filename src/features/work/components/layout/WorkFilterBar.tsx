import { useMemo, useState } from 'react';
import { Bookmark, ChevronDown, Flag, ListFilter, Search, UserRound, X } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useCreateWorkFilter,
  useDeleteWorkFilter,
  useWorkFilters,
} from '../../hooks/useWorkProjectResources';
import { getAuthUser } from '../../../../utils/authUtils';
import {
  countActiveFilters,
  deserializeFilters,
  EMPTY_FILTERS,
  serializeFilters,
  UNASSIGNED,
  type WorkTaskFilters,
} from '../../utils/taskFilters';
import { cx } from '../../utils/cx';
import {
  CREATABLE_TASK_TYPES,
  PRIORITY_META,
  PRIORITY_ORDER,
  TASK_TYPE_META,
} from '../../utils/workMeta';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';
import { PickerMenu } from '../shared/PickerMenu';

import styles from './WorkLayout.module.scss';

interface WorkFilterBarProps {
  projectId: string;
  filters: WorkTaskFilters;
  onChange: (filters: WorkTaskFilters) => void;
  /** Receives the element at the end of the bar, where a view can portal its own controls */
  endSlotRef?: (el: HTMLDivElement | null) => void;
}

/** How many assignee avatars to show inline before collapsing into the picker */
const INLINE_AVATARS = 5;

const FLAGGED = 'flag:only';
const HIDE_DONE = 'done:hide';

export const WorkFilterBar = ({ projectId, filters, onChange, endSlotRef }: WorkFilterBarProps) => {
  const { board, topLevelTasks, labels } = useWorkBoard(projectId);
  const { data: savedFilters = [] } = useWorkFilters(projectId);
  const createFilter = useCreateWorkFilter(projectId);
  const deleteFilter = useDeleteWorkFilter(projectId);
  const [isSaving, setIsSaving] = useState(false);
  const [filterName, setFilterName] = useState('');
  const [shareFilter, setShareFilter] = useState(false);
  const currentUserId = getAuthUser()?.id;

  // Show people who actually have work in this project first
  const members = useMemo(() => {
    const counts = new Map<string, number>();
    topLevelTasks.forEach((t) => {
      if (t.assignee_id) counts.set(t.assignee_id, (counts.get(t.assignee_id) ?? 0) + 1);
    });
    return [...(board?.teamMembers ?? [])].sort(
      (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0),
    );
  }, [board?.teamMembers, topLevelTasks]);

  const activeCount = countActiveFilters(filters);
  const extraMembers = Math.max(0, members.length - INLINE_AVATARS);
  const inlineIds = new Set(members.slice(0, INLINE_AVATARS).map((m) => m.id));
  /** Selected people who are not visible as an avatar */
  const hiddenAssignees = filters.assignees.filter((id) => !inlineIds.has(id)).length;

  // Type, priority, label and the two toggles share one menu: values are prefixed by kind
  const filterOptions = [
    ...[...CREATABLE_TASK_TYPES, 'SUB_ITEM' as const].map((t) => ({
      value: `type:${t}`,
      label: TASK_TYPE_META[t].label,
      hint: 'Type',
      icon: <TaskTypeIcon type={t} size={12} />,
    })),
    ...PRIORITY_ORDER.map((p) => ({
      value: `priority:${p}`,
      label: PRIORITY_META[p].label,
      hint: 'Priority',
      icon: <PriorityIcon priority={p} />,
    })),
    ...labels.map((l) => ({ value: `label:${l}`, label: l, hint: 'Label' })),
    { value: FLAGGED, label: 'Flagged only', icon: <Flag size={12} aria-hidden /> },
    { value: HIDE_DONE, label: 'Hide done' },
  ];
  const filterValues = [
    ...filters.types.map((t) => `type:${t}`),
    ...filters.priorities.map((p) => `priority:${p}`),
    ...filters.labels.map((l) => `label:${l}`),
    ...(filters.flaggedOnly ? [FLAGGED] : []),
    ...(filters.hideDone ? [HIDE_DONE] : []),
  ];
  const menuCount = filterValues.length;

  function handleFilterMenu(values: string[]) {
    const pick = (kind: string) =>
      values.filter((v) => v.startsWith(`${kind}:`)).map((v) => v.slice(kind.length + 1));
    onChange({
      ...filters,
      types: pick('type') as WorkTaskFilters['types'],
      priorities: pick('priority') as WorkTaskFilters['priorities'],
      labels: pick('label'),
      flaggedOnly: values.includes(FLAGGED),
      hideDone: values.includes(HIDE_DONE),
    });
  }
  const serialized = serializeFilters(filters);
  const activeSaved = savedFilters.find((f) => f.query === serialized);

  const toggle = <K extends 'assignees' | 'priorities' | 'types' | 'labels'>(
    key: K,
    value: WorkTaskFilters[K][number],
  ) => {
    const list = filters[key] as string[];
    const next = list.includes(value as string)
      ? list.filter((v) => v !== value)
      : [...list, value as string];
    onChange({ ...filters, [key]: next });
  };

  function handleSaveFilter() {
    const name = filterName.trim();
    if (!name) return;
    createFilter.mutate(
      { name, query: serialized, is_shared: shareFilter },
      {
        onSuccess: () => {
          setIsSaving(false);
          setFilterName('');
          setShareFilter(false);
        },
      },
    );
  }

  return (
    <div className={styles.filterBar}>
      <label className={styles.search}>
        <Search size={15} aria-hidden />
        <input
          value={filters.text}
          onChange={(e) => onChange({ ...filters, text: e.target.value })}
          placeholder="Search this project"
          aria-label="Search tasks"
        />
        {filters.text && (
          <button
            type="button"
            className={styles.searchClear}
            onClick={() => onChange({ ...filters, text: '' })}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </label>

      <div className={styles.avatarFilter} role="group" aria-label="Filter by assignee">
        {members.slice(0, INLINE_AVATARS).map((m) => (
          <button
            key={m.id}
            type="button"
            className={cx(
              styles.avatarToggle,
              filters.assignees.includes(m.id) && styles.avatarToggleActive,
            )}
            onClick={() => toggle('assignees', m.id)}
            aria-pressed={filters.assignees.includes(m.id)}
            title={m.name}
          >
            <MemberAvatar member={m} size="sm" />
          </button>
        ))}
        <PickerMenu
          multiple
          value={filters.assignees}
          searchable
          placeholder="Search people…"
          options={[
            ...(currentUserId ? [{ value: currentUserId, label: 'Me' }] : []),
            {
              value: UNASSIGNED,
              label: 'Unassigned',
              icon: <MemberAvatar member={null} size="xs" />,
            },
            ...members
              .filter((m) => m.id !== currentUserId)
              .map((m) => ({
                value: m.id,
                label: m.name,
                icon: <MemberAvatar member={m} size="xs" />,
              })),
          ]}
          onChange={(v) => onChange({ ...filters, assignees: v })}
          trigger={() => (
            <span
              className={cx(
                styles.peopleTrigger,
                hiddenAssignees > 0 && styles.peopleTriggerActive,
              )}
              title="Filter by person"
            >
              {extraMembers > 0 ? `+${extraMembers}` : <UserRound size={14} aria-hidden />}
            </span>
          )}
        />
      </div>

      <PickerMenu
        multiple
        searchable
        placeholder="Search filters…"
        value={filterValues}
        options={filterOptions}
        onChange={handleFilterMenu}
        trigger={() => (
          <span className={cx(styles.filterChip, menuCount > 0 && styles.filterChipActive)}>
            <ListFilter size={14} aria-hidden />
            Filter
            {menuCount > 0 && <span className={styles.count}>{menuCount}</span>}
          </span>
        )}
      />

      {activeCount > 0 && (
        <button type="button" className={styles.clearAll} onClick={() => onChange(EMPTY_FILTERS)}>
          Clear filters
        </button>
      )}

      <div className={styles.filterBarEnd}>
        <div ref={endSlotRef} className={styles.viewSlot} />
        <PickerMenu
          value={activeSaved?.id ?? null}
          align="right"
          options={savedFilters.map((f) => ({
            value: f.id,
            label: f.is_shared ? `${f.name} (shared)` : f.name,
          }))}
          emptyText="No saved filters yet"
          onChange={(id) => {
            const saved = savedFilters.find((f) => f.id === id);
            if (saved) onChange(deserializeFilters(saved.query));
          }}
          footer={(close) => (
            <div className={styles.savedFooter}>
              {isSaving ? (
                <form
                  className={styles.saveForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveFilter();
                  }}
                >
                  <input
                    autoFocus
                    value={filterName}
                    onChange={(e) => setFilterName(e.target.value)}
                    placeholder="Filter name"
                    maxLength={80}
                    aria-label="Saved filter name"
                  />
                  <button type="submit" disabled={!filterName.trim() || createFilter.isPending}>
                    Save
                  </button>
                  <label className={styles.shareToggle}>
                    <input
                      type="checkbox"
                      checked={shareFilter}
                      onChange={(e) => setShareFilter(e.target.checked)}
                    />
                    Share with everyone in this project
                  </label>
                </form>
              ) : (
                <button
                  type="button"
                  className={styles.savedAction}
                  disabled={activeCount === 0}
                  title={activeCount === 0 ? 'Set some filters first' : undefined}
                  onClick={() => setIsSaving(true)}
                >
                  Save current filters…
                </button>
              )}
              {activeSaved && activeSaved.owner_id === currentUserId && (
                <button
                  type="button"
                  className={cx(styles.savedAction, styles.savedActionDanger)}
                  onClick={() => {
                    deleteFilter.mutate(activeSaved.id);
                    close();
                  }}
                >
                  Delete “{activeSaved.name}”
                </button>
              )}
            </div>
          )}
          trigger={() => (
            <span className={cx(styles.filterChip, activeSaved && styles.filterChipActive)}>
              <Bookmark size={13} aria-hidden />
              {activeSaved ? activeSaved.name : 'Saved'}
              <ChevronDown size={14} aria-hidden />
            </span>
          )}
        />
      </div>
    </div>
  );
};
