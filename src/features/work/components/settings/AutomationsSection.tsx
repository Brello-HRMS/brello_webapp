import { useState } from 'react';
import { Pencil, Plus, Trash2, Zap } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import {
  useDeleteWorkAutomation,
  useUpdateWorkAutomation,
  useWorkAutomations,
} from '../../hooks/useWorkProjectResources';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import { cx } from '../../utils/cx';

import { AddAutomationModal } from './AddAutomationModal';
import { ConfirmDialog } from './ConfirmDialog';
import { describeActions, TRIGGER_META } from './automationMeta';
import styles from './Settings.module.scss';

import type { WorkAutomationRule } from '../../types/workTypes';

export const AutomationsSection = ({ projectId }: { projectId: string }) => {
  const { statusById } = useWorkBoard(projectId);
  const { data: rules = [], isLoading, isError, refetch } = useWorkAutomations(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const deleteRule = useDeleteWorkAutomation(projectId);
  const updateRule = useUpdateWorkAutomation(projectId);
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<WorkAutomationRule | null>(null);
  const [toDelete, setToDelete] = useState<WorkAutomationRule | null>(null);

  const addButton = canCreate && (
    <button type="button" className={styles.primaryButton} onClick={() => setIsAdding(true)}>
      <Plus size={14} aria-hidden />
      New automation
    </button>
  );

  return (
    <section aria-labelledby="settings-automations-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-automations-title" className={styles.sectionTitle}>
            Automations
          </h2>
          <p className={styles.sectionHint}>
            Rules that update tasks for you when something happens.
          </p>
        </div>
        {rules.length > 0 && addButton}
      </header>

      {isLoading ? (
        <WorkSkeleton rows={3} />
      ) : isError ? (
        <WorkErrorState onRetry={() => void refetch()} />
      ) : rules.length === 0 ? (
        <WorkEmptyState
          icon={<Zap size={28} />}
          title="No automations yet"
          description="For example: when a task moves to Blocked, flag it so the team sees it."
          action={addButton || undefined}
        />
      ) : (
        <ul className={styles.ruleList}>
          {rules.map((rule) => {
            const trigger = TRIGGER_META[rule.trigger_type];
            return (
              <li key={rule.id} className={styles.ruleItem}>
                <Zap size={16} className={styles.ruleIcon} aria-hidden />
                <div className={styles.ruleBody}>
                  <div className={styles.ruleTitleRow}>
                    <span className={styles.strong}>{rule.name}</span>
                    {!canEdit && (
                      <span className={cx(styles.badge, !rule.is_enabled && styles.badgeMuted)}>
                        {rule.is_enabled ? 'On' : 'Off'}
                      </span>
                    )}
                  </div>
                  <p className={styles.ruleSentence}>
                    {trigger?.phrase ?? rule.trigger_type} → {describeActions(rule, statusById)}
                  </p>
                </div>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.is_enabled}
                      aria-label={`${rule.is_enabled ? 'Turn off' : 'Turn on'} ${rule.name}`}
                      className={cx(styles.switch, rule.is_enabled && styles.switchOn)}
                      onClick={() =>
                        updateRule.mutate({
                          ruleId: rule.id,
                          payload: { is_enabled: !rule.is_enabled },
                        })
                      }
                    >
                      <span className={styles.switchThumb} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => setEditing(rule)}
                      aria-label={`Edit automation ${rule.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                  </>
                )}
                {canDelete && (
                  <button
                    type="button"
                    className={cx(styles.iconButton, styles.iconButtonDanger)}
                    onClick={() => setToDelete(rule)}
                    aria-label={`Delete automation ${rule.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AddAutomationModal
        projectId={projectId}
        isOpen={isAdding || !!editing}
        rule={editing}
        onClose={() => {
          setIsAdding(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        isOpen={!!toDelete}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The rule stops running immediately. Tasks it already changed stay as they are."
        isLoading={deleteRule.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && deleteRule.mutate(toDelete.id, { onSettled: () => setToDelete(null) })
        }
      />
    </section>
  );
};
