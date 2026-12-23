import { useState } from 'react';
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react';

import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useDeleteWorkCustomField } from '../../hooks/useWorkProjectResources';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { WorkEmptyState } from '../shared/WorkStates';
import { FIELD_TYPE_META } from '../../utils/workMeta';
import { cx } from '../../utils/cx';

import { AddFieldModal } from './AddFieldModal';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './Settings.module.scss';

import type { WorkCustomField } from '../../types/workTypes';

export const CustomFieldsSection = ({ projectId }: { projectId: string }) => {
  const { board } = useWorkBoard(projectId);
  const { canCreate, canDelete } = useWorkPermissions();
  const deleteField = useDeleteWorkCustomField(projectId);
  const [isAdding, setIsAdding] = useState(false);
  const [toDelete, setToDelete] = useState<WorkCustomField | null>(null);

  const fields = [...(board?.customFields ?? [])].sort((a, b) => a.position - b.position);

  const addButton = canCreate && (
    <button type="button" className={styles.primaryButton} onClick={() => setIsAdding(true)}>
      <Plus size={14} aria-hidden />
      Add field
    </button>
  );

  return (
    <section aria-labelledby="settings-fields-title" className={styles.stack}>
      <header className={styles.sectionHeader}>
        <div>
          <h2 id="settings-fields-title" className={styles.sectionTitle}>
            Custom fields
          </h2>
          <p className={styles.sectionHint}>
            Extra properties tracked on every task in this project.
          </p>
        </div>
        {fields.length > 0 && addButton}
      </header>

      {fields.length === 0 ? (
        <WorkEmptyState
          icon={<SlidersHorizontal size={28} />}
          title="No custom fields yet"
          description="Add fields like Customer, Environment or Severity to capture what matters to your team."
          action={addButton || undefined}
        />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Field</th>
                <th>Type</th>
                <th>Options</th>
                <th className={styles.centerCell}>Required</th>
                <th className={styles.centerCell}>On cards</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field.id}>
                  <td>
                    <span className={styles.strong}>{field.label}</span>
                    <code className={cx(styles.code, styles.keyCode)}>{field.key}</code>
                  </td>
                  <td>{FIELD_TYPE_META[field.field_type]?.label ?? field.field_type}</td>
                  <td>
                    {field.options.length > 0 ? (
                      <span className={styles.optionChips}>
                        {field.options.slice(0, 4).map((o) => (
                          <span key={o.value} className={styles.optionChip}>
                            {o.color && (
                              <span
                                className={styles.matrixDot}
                                style={{ backgroundColor: o.color }}
                                aria-hidden
                              />
                            )}
                            {o.label}
                          </span>
                        ))}
                        {field.options.length > 4 && (
                          <span className={styles.muted}>+{field.options.length - 4}</span>
                        )}
                      </span>
                    ) : (
                      <span className={styles.muted}>—</span>
                    )}
                  </td>
                  <td className={styles.centerCell}>{field.is_required ? 'Yes' : 'No'}</td>
                  <td className={styles.centerCell}>{field.show_on_card ? 'Yes' : 'No'}</td>
                  <td className={styles.actionsCell}>
                    {canDelete && (
                      <button
                        type="button"
                        className={cx(styles.iconButton, styles.iconButtonDanger)}
                        onClick={() => setToDelete(field)}
                        aria-label={`Delete ${field.label}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className={styles.smallNote}>
        Fields can be added and deleted. Editing an existing field isn&apos;t available yet.
      </p>

      <AddFieldModal projectId={projectId} isOpen={isAdding} onClose={() => setIsAdding(false)} />

      <ConfirmDialog
        isOpen={!!toDelete}
        title={`Delete “${toDelete?.label ?? ''}”?`}
        description="The field disappears from every task in this project. Values already entered are kept in the data but no longer shown."
        isLoading={deleteField.isPending}
        onClose={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && deleteField.mutate(toDelete.id, { onSettled: () => setToDelete(null) })
        }
      />
    </section>
  );
};
