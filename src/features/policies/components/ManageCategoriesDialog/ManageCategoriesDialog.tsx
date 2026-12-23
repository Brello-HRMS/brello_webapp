import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { Dialog, Button, WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { usePolicyTypes } from '../../hooks/usePolicyTypes';
import { useCreatePolicyType } from '../../hooks/useCreatePolicyType';
import { useUpdatePolicyType } from '../../hooks/useUpdatePolicyType';
import { useDeletePolicyType } from '../../hooks/useDeletePolicyType';
import { getCategoryIcon, getCategoryIconStyle } from '../../utils/categoryIcon';

import styles from './ManageCategoriesDialog.module.scss';

import type { PolicyType } from '../../types/policyType';

interface ManageCategoriesDialogProps {
  open: boolean;
  onClose: () => void;
  /** Number of policies per category id, so categories in use can't be deleted */
  policyCounts: Record<string, number>;
}

/** Add, rename and delete policy categories in one place. */
export const ManageCategoriesDialog: React.FC<ManageCategoriesDialogProps> = ({
  open,
  onClose,
  policyCounts,
}) => {
  const { data: types = [] } = usePolicyTypes();
  const { mutate: createType, isPending: isCreating } = useCreatePolicyType();
  const { mutate: updateType } = useUpdatePolicyType();
  const { mutate: deleteType, isPending: isDeleting } = useDeletePolicyType();

  const [newName, setNewName] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<PolicyType | null>(null);

  const commitRename = (type: PolicyType) => {
    const draft = drafts[type.id];
    if (draft === undefined) return;
    const trimmed = draft.trim();
    setDrafts(({ [type.id]: _omit, ...rest }) => rest);
    if (trimmed.length >= 2 && trimmed !== type.name) {
      updateType({ id: type.id, params: { name: trimmed } });
    }
  };

  const handleAdd = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) return;
    createType(
      { name: trimmed, icon: 'description', status: 'ACTIVE' },
      { onSuccess: () => setNewName('') },
    );
  };

  return (
    <>
      <Dialog
        title="Manage categories"
        open={open}
        onClose={onClose}
        maxWidth="440px"
        position="right"
        actions={
          <Button variant="secondary" type="button" onClick={onClose}>
            Done
          </Button>
        }
      >
        <p className={styles.hint}>Click a name to rename it. Changes save automatically.</p>

        <div className={styles.list}>
          {types.length === 0 && <p className={styles.empty}>No categories yet.</p>}
          {types.map((type) => {
            const count = policyCounts[type.id] ?? 0;
            return (
              <div key={type.id} className={styles.row}>
                <span className={styles.icon} style={getCategoryIconStyle(type.icon)}>
                  {getCategoryIcon(type.icon, 16)}
                </span>
                <input
                  className={styles.nameInput}
                  aria-label={`Category name: ${type.name}`}
                  value={drafts[type.id] ?? type.name}
                  maxLength={255}
                  onChange={(e) => setDrafts((d) => ({ ...d, [type.id]: e.target.value }))}
                  onBlur={() => commitRename(type)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                      setDrafts(({ [type.id]: _omit, ...rest }) => rest);
                    }
                  }}
                />
                <span className={styles.count}>
                  {count} {count === 1 ? 'policy' : 'policies'}
                </span>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={`Delete ${type.name}`}
                  title={count > 0 ? 'Move or delete its policies first' : 'Delete'}
                  disabled={count > 0}
                  onClick={() => setToDelete(type)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>

        <form className={styles.addRow} onSubmit={handleAdd}>
          <Input
            placeholder="New category name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            aria-label="New category name"
          />
          <Button
            variant="secondary"
            type="submit"
            isLoading={isCreating}
            disabled={newName.trim().length < 2 || isCreating}
          >
            <Plus size={16} />
            Add
          </Button>
        </form>
      </Dialog>

      <WarningModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete category?"
        description={`"${toDelete?.name}" will be removed. This can't be undone.`}
        actionLabel="Delete"
        isActionLoading={isDeleting}
        onAction={() => {
          if (!toDelete) return;
          deleteType(toDelete.id, { onSettled: () => setToDelete(null) });
        }}
      />
    </>
  );
};

export default ManageCategoriesDialog;
