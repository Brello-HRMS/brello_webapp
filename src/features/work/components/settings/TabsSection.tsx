import { ArrowDown, ArrowUp } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useUpdateWorkCustomization, useWorkPreferences } from '../../hooks/useWorkCustomization';
import { ALL_TABS, DEFAULT_TAB_SETTINGS } from '../../utils/workSchema';
import { cx } from '../../utils/cx';

import styles from './Settings.module.scss';

import type { WorkProjectTab, WorkTabSettings } from '../../types/workTypes';

const TAB_LABELS: Record<WorkProjectTab, string> = {
  board: 'Board',
  list: 'List',
  backlog: 'Backlog',
  timeline: 'Timeline',
  workload: 'Workload',
  docs: 'Docs',
  reports: 'Reports',
};

/** Project tabs (everyone) and the person's own landing tab. */
export const TabsSection = ({ projectId }: { projectId: string }) => {
  const { board, sprintsEnabled } = useWorkBoard(projectId);
  const { canEdit } = useWorkPermissions();
  const save = useUpdateWorkCustomization(projectId);
  const { prefs, update } = useWorkPreferences(projectId);
  if (!board) return null;

  const current = board.project.tab_settings ?? DEFAULT_TAB_SETTINGS;
  const order = [
    ...current.order.filter((t) => ALL_TABS.includes(t)),
    ...ALL_TABS.filter((t) => !current.order.includes(t)),
  ].filter((t) => sprintsEnabled || t !== 'backlog');
  const shown = order.filter((t) => !current.hidden.includes(t));

  const apply = (next: Partial<WorkTabSettings>) =>
    save.mutate({
      tab_settings: {
        hidden: current.hidden,
        order: current.order.length ? current.order : ALL_TABS,
        default_tab: current.default_tab,
        ...next,
      },
    });

  function move(tab: WorkProjectTab, delta: -1 | 1) {
    const next = [...order];
    const i = next.indexOf(tab);
    const j = i + delta;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    // Backlog keeps its place when it's hidden by Simple mode
    const full = sprintsEnabled ? next : [...next, 'backlog' as const];
    apply({ order: full });
  }

  return (
    <section aria-labelledby="settings-tabs-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-tabs-title" className={styles.sectionTitle}>
            Tabs
          </h2>
          <p className={styles.sectionHint}>
            Choose which views this project shows and in what order. Hidden tabs still open from a
            link.
          </p>
        </div>
      </header>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Project tabs</h3>
        <ul className={styles.schemaList}>
          {order.map((tab, i) => {
            const isShown = shown.includes(tab);
            const isDefault = current.default_tab === tab;
            return (
              <li key={tab} className={cx(styles.schemaRow, !isShown && styles.schemaRowOff)}>
                <label className={styles.schemaCheck}>
                  <input
                    type="checkbox"
                    checked={isShown}
                    disabled={
                      !canEdit || save.isPending || isDefault || (isShown && shown.length <= 1)
                    }
                    onChange={() =>
                      apply({
                        hidden: isShown
                          ? [...current.hidden, tab]
                          : current.hidden.filter((t) => t !== tab),
                      })
                    }
                  />
                  {TAB_LABELS[tab]}
                </label>
                <label className={styles.schemaDefault} title="Where the project opens">
                  <input
                    type="radio"
                    name="default-tab"
                    checked={isDefault}
                    disabled={!canEdit || save.isPending || !isShown}
                    onChange={() => apply({ default_tab: tab })}
                  />
                  Opens here
                </label>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={i === 0 || save.isPending}
                      onClick={() => move(tab, -1)}
                      aria-label={`Move ${TAB_LABELS[tab]} left`}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={i === order.length - 1 || save.isPending}
                      onClick={() => move(tab, 1)}
                      aria-label={`Move ${TAB_LABELS[tab]} right`}
                    >
                      <ArrowDown size={14} />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {!canEdit && (
          <p className={styles.smallNote}>Only people who can edit the project change its tabs.</p>
        )}
      </div>

      <div className={cx(styles.card, styles.toggleCard)}>
        <div>
          <h3 className={styles.cardTitle} id="settings-my-tab-title">
            Your landing tab
          </h3>
          <p className={styles.sectionHint}>
            Just for you, on any device. Your board, list and column choices are saved the same way.
          </p>
        </div>
        <select
          className={cx(styles.formInput, styles.myTabSelect)}
          aria-labelledby="settings-my-tab-title"
          value={prefs?.default_tab ?? ''}
          onChange={(e) => update({ default_tab: e.target.value || null })}
        >
          <option value="">Project default ({TAB_LABELS[current.default_tab]})</option>
          {shown.map((t) => (
            <option key={t} value={t}>
              {TAB_LABELS[t]}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
};
