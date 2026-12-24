import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import {
  useUpdateWorkCustomization,
  useWorkCustomizationUsage,
} from '../../hooks/useWorkCustomization';
import {
  buildWorkSchema,
  PRIORITY_ICONS,
  SYSTEM_TYPE_KEYS,
  TYPE_ICONS,
} from '../../utils/workSchema';
import { WORK_COLOR_SWATCHES } from '../../utils/workMeta';
import { cx } from '../../utils/cx';
import { PickerMenu } from '../shared/PickerMenu';

import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkPriorityDef, WorkTypeDef } from '../../types/workTypes';

type Kind = 'type' | 'priority';

/** Keys are internal; new entries get a random one */
const newKey = (prefix: string, taken: string[]) => {
  let key = '';
  do {
    key = `${prefix}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  } while (taken.includes(key));
  return key;
};

/** Removing something still in use asks where its items should go */
interface PendingRemoval {
  kind: Kind;
  key: string;
  label: string;
  count: number;
}

export const TypesPrioritiesSection = ({ projectId }: { projectId: string }) => {
  const { board } = useWorkBoard(projectId);
  const { canEdit } = useWorkPermissions();
  const save = useUpdateWorkCustomization(projectId);
  const { data: usage } = useWorkCustomizationUsage(projectId);
  const saved = useMemo(() => buildWorkSchema(board?.project), [board?.project]);

  const [types, setTypes] = useState<WorkTypeDef[]>(saved.types);
  const [priorities, setPriorities] = useState<WorkPriorityDef[]>(saved.priorities);
  const [typeMoves, setTypeMoves] = useState<Record<string, string>>({});
  const [priorityMoves, setPriorityMoves] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingRemoval | null>(null);
  const [moveTo, setMoveTo] = useState('');

  const dirty =
    JSON.stringify(types) !== JSON.stringify(saved.types) ||
    JSON.stringify(priorities) !== JSON.stringify(saved.priorities);

  function reset() {
    setTypes(saved.types);
    setPriorities(saved.priorities);
    setTypeMoves({});
    setPriorityMoves({});
  }

  function handleSave() {
    save.mutate(
      {
        task_types: types,
        priorities,
        type_replacements: typeMoves,
        priority_replacements: priorityMoves,
      },
      {
        onSuccess: (res) => {
          setTypes(buildWorkSchema(res.project).types);
          setPriorities(buildWorkSchema(res.project).priorities);
          setTypeMoves({});
          setPriorityMoves({});
        },
      },
    );
  }

  const patchType = (key: string, patch: Partial<WorkTypeDef>) =>
    setTypes((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  const patchPriority = (key: string, patch: Partial<WorkPriorityDef>) =>
    setPriorities((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  function requestRemove(kind: Kind, key: string, label: string) {
    const count = (kind === 'type' ? usage?.types : usage?.priorities)?.[key] ?? 0;
    if (count === 0) {
      finishRemove(kind, key, null);
      return;
    }
    const options = (kind === 'type' ? usableTypeKeys : priorities.map((p) => p.key)).filter(
      (k) => k !== key,
    );
    setMoveTo(options[0] ?? '');
    setPending({ kind, key, label, count });
  }

  function finishRemove(kind: Kind, key: string, target: string | null) {
    if (kind === 'type') {
      setTypes((list) => list.filter((t) => t.key !== key));
      if (target) setTypeMoves((m) => ({ ...m, [key]: target }));
    } else {
      setPriorities((list) => {
        const next = list.filter((p) => p.key !== key);
        // Keep a default when the default one goes
        return next.some((p) => p.is_default)
          ? next
          : next.map((p, i) =>
              i === Math.floor(next.length / 2) ? { ...p, is_default: true } : p,
            );
      });
      if (target) setPriorityMoves((m) => ({ ...m, [key]: target }));
    }
  }

  function movePriority(key: string, delta: -1 | 1) {
    setPriorities((list) => {
      const i = list.findIndex((p) => p.key === key);
      const j = i + delta;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  const usableTypeKeys = types.filter((t) => !t.archived && t.key !== 'SUB_ITEM').map((t) => t.key);
  const customCount = types.filter((t) => !t.archived && !SYSTEM_TYPE_KEYS.includes(t.key)).length;

  const swatchPicker = (color: string, onPick: (c: string) => void, label: string) => (
    <PickerMenu
      value={color}
      disabled={!canEdit}
      ariaLabel={`${label} colour`}
      options={WORK_COLOR_SWATCHES.map((c) => ({
        value: c,
        label: c,
        icon: <span className={styles.swatchStatic} style={{ backgroundColor: c }} />,
      }))}
      onChange={onPick}
      trigger={() => (
        <span className={styles.schemaSwatch} style={{ backgroundColor: color }} title="Colour" />
      )}
    />
  );

  const iconPicker = (
    icons: Record<string, typeof Plus>,
    icon: string,
    color: string,
    onPick: (i: string) => void,
    label: string,
    filled: boolean,
  ) => {
    const Current = icons[icon] ?? Plus;
    return (
      <PickerMenu
        value={icon}
        disabled={!canEdit}
        ariaLabel={`${label} icon`}
        options={Object.entries(icons).map(([name, Icon]) => ({
          value: name,
          label: name.replace(/-/g, ' '),
          icon: <Icon size={14} color={color} />,
        }))}
        onChange={onPick}
        trigger={() => (
          <span
            className={cx(styles.schemaIcon, filled && styles.schemaIconFilled)}
            style={filled ? { backgroundColor: color } : undefined}
            title="Icon"
          >
            <Current size={14} color={filled ? '#fff' : color} strokeWidth={2.5} />
          </span>
        )}
      />
    );
  };

  const countLabel = (n: number | undefined) =>
    n ? `${n} ${n === 1 ? 'task' : 'tasks'}` : 'Not used';

  return (
    <section aria-labelledby="settings-schema-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-schema-title" className={styles.sectionTitle}>
            Types & priorities
          </h2>
          <p className={styles.sectionHint}>
            Name, colour and order them to match how this team works. Epic and Sub-item are built in
            and can be renamed but not removed.
          </p>
        </div>
      </header>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Task types</h3>
        <ul className={styles.schemaList}>
          {types.map((t) => {
            const isSystem = SYSTEM_TYPE_KEYS.includes(t.key);
            return (
              <li key={t.key} className={cx(styles.schemaRow, t.archived && styles.schemaRowOff)}>
                {iconPicker(
                  TYPE_ICONS,
                  t.icon,
                  t.color,
                  (icon) => patchType(t.key, { icon }),
                  t.label,
                  true,
                )}
                <input
                  className={cx(styles.formInput, styles.schemaName)}
                  value={t.label}
                  maxLength={40}
                  disabled={!canEdit}
                  aria-label="Type name"
                  onChange={(e) => patchType(t.key, { label: e.target.value })}
                />
                {swatchPicker(t.color, (color) => patchType(t.key, { color }), t.label)}
                <span className={styles.schemaMeta}>
                  {isSystem
                    ? 'Built in'
                    : t.archived
                      ? 'Archived'
                      : countLabel(usage?.types[t.key])}
                </span>
                {canEdit && !isSystem && (
                  <>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={!t.archived && customCount <= 1}
                      onClick={() => patchType(t.key, { archived: !t.archived })}
                      aria-label={t.archived ? `Restore ${t.label}` : `Archive ${t.label}`}
                      title={
                        t.archived
                          ? 'Restore'
                          : 'Archive: hide from new tasks, keep it on existing ones'
                      }
                    >
                      {t.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    </button>
                    <button
                      type="button"
                      className={cx(styles.iconButton, styles.iconButtonDanger)}
                      disabled={!t.archived && customCount <= 1}
                      onClick={() => requestRemove('type', t.key, t.label)}
                      aria-label={`Delete ${t.label}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {canEdit && types.length < 20 && (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() =>
              setTypes((list) => [
                ...list,
                {
                  key: newKey(
                    'T',
                    list.map((t) => t.key),
                  ),
                  label: `New type ${list.length - 1}`,
                  color: WORK_COLOR_SWATCHES[list.length % WORK_COLOR_SWATCHES.length],
                  icon: 'star',
                },
              ])
            }
          >
            <Plus size={14} aria-hidden /> Add type
          </button>
        )}
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Priorities</h3>
        <p className={styles.sectionHint}>Highest first. New tasks get the default.</p>
        <ul className={styles.schemaList}>
          {priorities.map((p, i) => (
            <li key={p.key} className={styles.schemaRow}>
              {iconPicker(
                PRIORITY_ICONS,
                p.icon,
                p.color,
                (icon) => patchPriority(p.key, { icon }),
                p.label,
                false,
              )}
              <input
                className={cx(styles.formInput, styles.schemaName)}
                value={p.label}
                maxLength={40}
                disabled={!canEdit}
                aria-label="Priority name"
                onChange={(e) => patchPriority(p.key, { label: e.target.value })}
              />
              {swatchPicker(p.color, (color) => patchPriority(p.key, { color }), p.label)}
              <label className={styles.schemaDefault}>
                <input
                  type="radio"
                  name="default-priority"
                  checked={!!p.is_default}
                  disabled={!canEdit}
                  onChange={() =>
                    setPriorities((list) =>
                      list.map((x) => ({ ...x, is_default: x.key === p.key || undefined })),
                    )
                  }
                />
                Default
              </label>
              <span className={styles.schemaMeta}>{countLabel(usage?.priorities[p.key])}</span>
              {canEdit && (
                <>
                  <button
                    type="button"
                    className={styles.iconButton}
                    disabled={i === 0}
                    onClick={() => movePriority(p.key, -1)}
                    aria-label={`Move ${p.label} up`}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    disabled={i === priorities.length - 1}
                    onClick={() => movePriority(p.key, 1)}
                    aria-label={`Move ${p.label} down`}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className={cx(styles.iconButton, styles.iconButtonDanger)}
                    disabled={priorities.length <= 2}
                    onClick={() => requestRemove('priority', p.key, p.label)}
                    aria-label={`Delete ${p.label}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        {canEdit && priorities.length < 10 && (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() =>
              setPriorities((list) => [
                ...list,
                {
                  key: newKey(
                    'P',
                    list.map((x) => x.key),
                  ),
                  label: `New priority ${list.length + 1}`,
                  color: '#64748b',
                  icon: 'circle',
                },
              ])
            }
          >
            <Plus size={14} aria-hidden /> Add priority
          </button>
        )}
      </div>

      {canEdit && (
        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={!dirty || save.isPending}
            onClick={reset}
          >
            Discard
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={!dirty || save.isPending}
            onClick={handleSave}
          >
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!pending}
        title={`Delete “${pending?.label ?? ''}”?`}
        confirmLabel="Delete"
        confirmDisabled={!moveTo}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending) finishRemove(pending.kind, pending.key, moveTo);
          setPending(null);
        }}
        description={
          pending && (
            <div className={styles.stack}>
              <p>
                {pending.count} {pending.count === 1 ? 'task uses' : 'tasks use'} it. Move them to:
              </p>
              <select
                className={styles.formInput}
                value={moveTo}
                aria-label="Move tasks to"
                onChange={(e) => setMoveTo(e.target.value)}
              >
                {(pending.kind === 'type'
                  ? types.filter((t) => usableTypeKeys.includes(t.key))
                  : priorities
                )
                  .filter((x) => x.key !== pending.key)
                  .map((x) => (
                    <option key={x.key} value={x.key}>
                      {x.label}
                    </option>
                  ))}
              </select>
              <p className={styles.smallNote}>Nothing changes until you save.</p>
            </div>
          )
        }
      />
    </section>
  );
};
