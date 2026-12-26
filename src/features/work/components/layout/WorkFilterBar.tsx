import { useMemo, useState, type ReactNode } from 'react';
import { Bookmark, Flag, ListFilter, Search, UserRound, X } from 'lucide-react';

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
import { useWorkSchema } from '../../hooks/useWorkSchema';
import { MemberAvatar, PriorityIcon, TaskTypeIcon } from '../shared/WorkBadges';
import { PickerMenu } from '../shared/PickerMenu';

import styles from './WorkLayout.module.scss';

import type { WorkTaskPriority, WorkTaskType } from '../../types/workTypes';

interface WorkFilterBarProps {
  projectId: string;
  filters: WorkTaskFilters;
  onChange: (filters: WorkTaskFilters) => void;
  /** Receives the element at the end of the bar, where a view can portal its own controls */
  endSlotRef?: (el: HTMLDivElement | null) => void;
}

/** Teammates shown as avatars beside the filters */
const QUICK_PEOPLE = 4;

const FLAGGED = 'flag:only';
const HIDE_DONE = 'done:hide';

interface ActiveChip {
  key: string;
  label: string;
  icon?: ReactNode;
  remove: () => void;
}

/**
 * Search, a "Me" toggle and one Filter menu (saved views at the top, then
 * People / Type / Priority / Label / Other). Active filters show as chips.
 */
export const WorkFilterBar = ({ projectId, filters, onChange, endSlotRef }: WorkFilterBarProps) => {
  const schema = useWorkSchema();
  const { board, topLevelTasks, labels, memberById } = useWorkBoard(projectId);
  const { data: savedFilters = [] } = useWorkFilters(projectId);
  const createFilter = useCreateWorkFilter(projectId);
  const deleteFilter = useDeleteWorkFilter(projectId);
  const [isSaving, setIsSaving] = useState(false);
  const [filterName, setFilterName] = useState('');
  const [shareFilter, setShareFilter] = useState(false);
  const currentUserId = getAuthUser()?.id;

  // People who actually have work in this project come first
  const { members, busyMembers } = useMemo(() => {
    const counts = new Map<string, number>();
    topLevelTasks.forEach((t) => {
      if (t.assignee_id) counts.set(t.assignee_id, (counts.get(t.assignee_id) ?? 0) + 1);
    });
    const sorted = [...(board?.teamMembers ?? [])].sort(
      (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0),
    );
    return {
      members: sorted,
      // One-click filters; "Me" has its own button
      busyMembers: sorted
        .filter((m) => counts.has(m.id) && m.id !== currentUserId)
        .slice(0, QUICK_PEOPLE),
    };
  }, [board?.teamMembers, topLevelTasks, currentUserId]);

  const activeCount = countActiveFilters(filters);
  const isMine = !!currentUserId && filters.assignees.includes(currentUserId);

  // Every section shares one menu: values are prefixed by kind
  const filterOptions = [
    {
      value: `person:${UNASSIGNED}`,
      label: 'Unassigned',
      group: 'People',
      icon: <MemberAvatar member={null} size="xs" />,
    },
    ...members.map((m) => ({
      value: `person:${m.id}`,
      label: m.id === currentUserId ? `${m.name} (me)` : m.name,
      group: 'People',
      icon: <MemberAvatar member={m} size="xs" />,
    })),
    ...[...schema.creatableTypes, 'SUB_ITEM'].map((t) => ({
      value: `type:${t}`,
      label: schema.typeMeta(t).label,
      group: 'Type',
      icon: <TaskTypeIcon type={t} size={12} />,
    })),
    ...schema.priorityOrder.map((p) => ({
      value: `priority:${p}`,
      label: schema.priorityMeta(p).label,
      group: 'Priority',
      icon: <PriorityIcon priority={p} />,
    })),
    ...labels.map((l) => ({ value: `label:${l}`, label: l, group: 'Label' })),
    {
      value: FLAGGED,
      label: 'Flagged only',
      group: 'Other',
      icon: <Flag size={12} aria-hidden />,
    },
    { value: HIDE_DONE, label: 'Hide done', group: 'Other' },
  ];
  const filterValues = [
    ...filters.assignees.map((a) => `person:${a}`),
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
      assignees: pick('person'),
      types: pick('type') as WorkTaskFilters['types'],
      priorities: pick('priority') as WorkTaskFilters['priorities'],
      labels: pick('label'),
      flaggedOnly: values.includes(FLAGGED),
      hideDone: values.includes(HIDE_DONE),
    });
  }

  function togglePerson(id: string) {
    onChange({
      ...filters,
      assignees: filters.assignees.includes(id)
        ? filters.assignees.filter((a) => a !== id)
        : [...filters.assignees, id],
    });
  }

  const serialized = serializeFilters(filters);
  const activeSaved = savedFilters.find((f) => f.query === serialized);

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

  const chips: ActiveChip[] = [
    // "Me" and the avatars already show when they are on
    ...filters.assignees
      .filter((id) => id !== currentUserId && !busyMembers.some((m) => m.id === id))
      .map((id) => {
        const member = id === UNASSIGNED ? null : memberById.get(id);
        return {
          key: `person:${id}`,
          label: id === UNASSIGNED ? 'Unassigned' : (member?.name ?? 'Former member'),
          icon: <MemberAvatar member={member ?? null} size="xs" />,
          remove: () =>
            onChange({ ...filters, assignees: filters.assignees.filter((a) => a !== id) }),
        };
      }),
    ...filters.types.map((t: WorkTaskType) => ({
      key: `type:${t}`,
      label: schema.typeMeta(t).label ?? t,
      icon: <TaskTypeIcon type={t} size={12} />,
      remove: () => onChange({ ...filters, types: filters.types.filter((x) => x !== t) }),
    })),
    ...filters.priorities.map((p: WorkTaskPriority) => ({
      key: `priority:${p}`,
      label: schema.priorityMeta(p).label ?? p,
      icon: <PriorityIcon priority={p} />,
      remove: () => onChange({ ...filters, priorities: filters.priorities.filter((x) => x !== p) }),
    })),
    ...filters.labels.map((l) => ({
      key: `label:${l}`,
      label: l,
      remove: () => onChange({ ...filters, labels: filters.labels.filter((x) => x !== l) }),
    })),
    ...(filters.flaggedOnly
      ? [
          {
            key: FLAGGED,
            label: 'Flagged only',
            icon: <Flag size={12} aria-hidden />,
            remove: () => onChange({ ...filters, flaggedOnly: false }),
          },
        ]
      : []),
    ...(filters.hideDone
      ? [
          {
            key: HIDE_DONE,
            label: 'Hide done',
            remove: () => onChange({ ...filters, hideDone: false }),
          },
        ]
      : []),
  ];

  const savedViews = (close: () => void) => (
    <div className={styles.savedViews}>
      <p className={styles.savedViewsTitle}>Saved views</p>
      {savedFilters.length === 0 && !isSaving && (
        <p className={styles.savedViewsEmpty}>Set some filters, then save them here.</p>
      )}
      {savedFilters.map((f) => (
        <button
          key={f.id}
          type="button"
          className={cx(styles.savedAction, f.id === activeSaved?.id && styles.savedActionActive)}
          onClick={() => {
            onChange(deserializeFilters(f.query));
            close();
          }}
        >
          <Bookmark size={13} aria-hidden />
          {f.name}
          {f.is_shared && <span className={styles.savedShared}>Shared</span>}
        </button>
      ))}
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
            placeholder="View name"
            maxLength={80}
            aria-label="Saved view name"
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
        activeCount > 0 &&
        !activeSaved && (
          <button
            type="button"
            className={cx(styles.savedAction, styles.savedActionPrimary)}
            onClick={() => setIsSaving(true)}
          >
            Save current filters as a view…
          </button>
        )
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
  );

  return (
    <>
      <div className={styles.filterBar}>
        <label className={styles.search}>
          <Search size={15} aria-hidden />
          <input
            value={filters.text}
            onChange={(e) => onChange({ ...filters, text: e.target.value })}
            placeholder="Search tasks"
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

        {busyMembers.length > 0 && (
          <div className={styles.people} role="group" aria-label="Filter by person">
            {busyMembers.map((m) => {
              const isOn = filters.assignees.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={cx(styles.person, isOn && styles.personOn)}
                  aria-pressed={isOn}
                  aria-label={`Only ${m.name}'s tasks`}
                  title={m.name}
                  onClick={() => togglePerson(m.id)}
                >
                  <MemberAvatar member={m} size="md" />
                </button>
              );
            })}
          </div>
        )}

        {currentUserId && (
          <button
            type="button"
            className={cx(styles.filterChip, isMine && styles.filterChipActive)}
            aria-pressed={isMine}
            onClick={() => togglePerson(currentUserId)}
            title="Only tasks assigned to me"
          >
            <UserRound size={14} aria-hidden />
            Me
          </button>
        )}

        <PickerMenu
          multiple
          searchable
          placeholder="Search filters…"
          value={filterValues}
          options={filterOptions}
          onChange={handleFilterMenu}
          header={savedViews}
          ariaLabel="Filter tasks"
          trigger={() => (
            <span
              className={cx(
                styles.filterChip,
                (menuCount > 0 || !!activeSaved) && styles.filterChipActive,
              )}
            >
              <ListFilter size={14} aria-hidden />
              {activeSaved ? activeSaved.name : 'Filter'}
              {menuCount > 0 && <span className={styles.count}>{menuCount}</span>}
            </span>
          )}
        />

        <div className={styles.filterBarEnd}>
          <div ref={endSlotRef} className={styles.viewSlot} />
        </div>
      </div>
      {(chips.length > 0 || activeCount > 1) && (
        <div className={styles.chipRow}>
          {chips.map((chip) => (
            <span key={chip.key} className={styles.activeChip}>
              {chip.icon}
              <span className={styles.activeChipLabel}>{chip.label}</span>
              <button
                type="button"
                className={styles.activeChipRemove}
                onClick={chip.remove}
                aria-label={`Remove filter: ${chip.label}`}
              >
                <X size={12} aria-hidden />
              </button>
            </span>
          ))}

          {activeCount > 1 && (
            <button
              type="button"
              className={styles.clearAll}
              onClick={() => onChange(EMPTY_FILTERS)}
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </>
  );
};
