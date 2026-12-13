import React, { useState } from 'react';
import { FilePen } from 'lucide-react';

import { Dialog, Button, MarkdownEditor } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { zodErrorsToFieldMap } from '../../../../utils/validation';
import { policyEditSchema } from '../../validation/policySchemas';

import styles from './PolicyViewDialog.module.scss';

import type { Policy } from '../../types/policyType';

interface PolicyViewDialogProps {
  open: boolean;
  policy: Policy | null;
  onClose: () => void;
  onEdit?: (policy: Policy) => Promise<void> | void;
  onDeactivate?: (policy: Policy) => void;
  isDeactivating?: boolean;
  isUpdating?: boolean;
  isLoading?: boolean;
}

export const PolicyViewDialog: React.FC<PolicyViewDialogProps> = ({
  open,
  policy,
  onClose,
  onEdit,
  onDeactivate,
  isDeactivating,
  isUpdating = false,
  isLoading,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(policy?.title || '');
  const [editContent, setEditContent] = useState(policy?.content || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!policy && !isLoading) return null;

  const handleSave = async () => {
    if (!policy || !onEdit) return;
    const parsed = policyEditSchema.safeParse({ title: editTitle, content: editContent });
    if (!parsed.success) {
      setErrors(zodErrorsToFieldMap(parsed.error));
      return;
    }
    setErrors({});
    try {
      await onEdit({ ...policy, title: parsed.data.title, content: parsed.data.content });
      setIsEditing(false);
    } catch {
      // Hook shows error toast; keep edit mode open
    }
  };

  const actions = (
    <div className={styles.actions}>
      {isEditing ? (
        <>
          <Button
            variant="secondary"
            type="button"
            onClick={() => {
              setErrors({});
              setIsEditing(false);
            }}
            disabled={isUpdating}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="button"
            onClick={handleSave}
            isLoading={isUpdating}
            disabled={isUpdating}
          >
            Save Changes
          </Button>
        </>
      ) : (
        <>
          {onDeactivate && (
            <Button
              variant="secondary"
              type="button"
              onClick={() => policy && onDeactivate(policy)}
              isLoading={isDeactivating}
              disabled={isLoading || !policy}
            >
              Deactivate
            </Button>
          )}
          {onEdit && (
            <Button
              variant="primary"
              type="button"
              onClick={() => {
                setEditTitle(policy?.title || '');
                setEditContent(policy?.content || '');
                setIsEditing(true);
              }}
              disabled={isLoading || !policy}
            >
              <FilePen size={16} />
              Edit Policy
            </Button>
          )}
        </>
      )}
    </div>
  );

  return (
    <Dialog
      title={isEditing ? 'Edit Policy' : policy?.title || 'Loading Policy...'}
      description={isEditing ? undefined : policy?.description}
      open={open}
      onClose={() => {
        setIsEditing(false);
        onClose();
      }}
      actions={actions}
      maxWidth="480px"
      position="right"
    >
      <div className={styles.content}>
        {isLoading ? (
          <div className={styles.loadingState}>
            <p>Fetching full policy content...</p>
          </div>
        ) : isEditing ? (
          <div className={styles.editForm}>
            <div className={styles.formGroup}>
              <label>Policy Title</label>
              <Input
                value={editTitle}
                onChange={(e) => {
                  setEditTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g. Remote Work Policy"
                error={errors.title}
              />
            </div>

            <div className={styles.editorContainer}>
              <MarkdownEditor
                value={editContent}
                onChange={(val) => {
                  setEditContent(val);
                  if (errors.content) setErrors((prev) => ({ ...prev, content: '' }));
                }}
              />
              {errors.content && (
                <span
                  style={{
                    color: 'var(--color-error, #ef4444)',
                    fontSize: '12px',
                    marginTop: '6px',
                    display: 'block',
                  }}
                >
                  {errors.content}
                </span>
              )}
            </div>
          </div>
        ) : policy?.content ? (
          <div className={styles.richContent}>
            <MarkdownEditor value={policy.content} previewOnly />
          </div>
        ) : (
          <p className={styles.placeholder}>No content available for this policy.</p>
        )}
      </div>
    </Dialog>
  );
};

export default PolicyViewDialog;
