import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FilePen } from 'lucide-react';

import { Dialog, Button, MarkdownEditor } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { policyEditSchema } from '../../validation/policySchemas';

type PolicyEditFormData = z.infer<typeof policyEditSchema>;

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

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PolicyEditFormData>({
    resolver: zodResolver(policyEditSchema),
    defaultValues: {
      title: policy?.title || '',
      content: policy?.content || '',
    },
  });

  if (!policy && !isLoading) return null;

  const handleSave = handleSubmit(async (data) => {
    if (!policy || !onEdit) return;
    try {
      await onEdit({ ...policy, title: data.title, content: data.content });
      setIsEditing(false);
    } catch {
      // Hook shows error toast; keep edit mode open
    }
  });

  const actions = (
    <div className={styles.actions}>
      {isEditing ? (
        <>
          <Button
            variant="secondary"
            type="button"
            onClick={() => {
              reset({ title: policy?.title || '', content: policy?.content || '' });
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
                reset({
                  title: policy?.title || '',
                  content: policy?.content || '',
                });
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
          <form className={styles.editForm} onSubmit={handleSave}>
            <div className={styles.formGroup}>
              <label>Policy Title</label>
              <Input
                {...register('title')}
                placeholder="e.g. Remote Work Policy"
                error={errors.title?.message}
              />
            </div>

            <div className={styles.editorContainer}>
              <Controller
                name="content"
                control={control}
                render={({ field }) => (
                  <MarkdownEditor value={field.value} onChange={field.onChange} />
                )}
              />
              {errors.content?.message && (
                <span
                  style={{
                    color: 'var(--color-error, #ef4444)',
                    fontSize: '12px',
                    marginTop: '6px',
                    display: 'block',
                  }}
                >
                  {errors.content.message}
                </span>
              )}
            </div>
          </form>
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
