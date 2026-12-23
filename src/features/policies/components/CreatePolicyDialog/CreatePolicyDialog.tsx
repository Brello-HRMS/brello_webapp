import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog, Button, MarkdownEditor } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { PolicyTypeSelect } from '../PolicyTypeSelect/PolicyTypeSelect';
import { usePolicyTypes } from '../../hooks/usePolicyTypes';
import { useCreatePolicyType } from '../../hooks/useCreatePolicyType';
import { useUpdatePolicyType } from '../../hooks/useUpdatePolicyType';
import { policyFormSchema } from '../../validation/policySchemas';

import styles from './CreatePolicyDialog.module.scss';

import type { Policy, PolicyFormData } from '../../types/policyType';

interface CreatePolicyDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (policy: PolicyFormData) => Promise<void> | void;
  isSaving?: boolean;
  /** When given, the drawer edits this policy instead of creating a new one. */
  policy?: Policy | null;
}

const emptyForm: PolicyFormData = {
  title: '',
  description: '',
  policyType: '',
  content: '',
};

const toFormData = (policy?: Policy | null): PolicyFormData =>
  policy
    ? {
        title: policy.title || '',
        description: policy.description || '',
        policyType: policy.type_id || '',
        content: policy.content || '',
      }
    : emptyForm;

/** One drawer for creating and editing a policy: title, category, description and content. */
export const CreatePolicyDialog: React.FC<CreatePolicyDialogProps> = ({
  open,
  onClose,
  onSuccess,
  isSaving = false,
  policy,
}) => {
  const isEdit = !!policy;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PolicyFormData>({
    resolver: zodResolver(policyFormSchema),
    defaultValues: toFormData(policy),
  });

  // Load the policy's current values each time the drawer opens (full content may arrive late)
  useEffect(() => {
    if (open) reset(toFormData(policy));
  }, [open, policy, reset]);

  const { data: policyTypes = [] } = usePolicyTypes();
  const { mutate: createPolicyType } = useCreatePolicyType();
  const { mutate: updatePolicyTypeMutation } = useUpdatePolicyType();

  const categoriesForSelect = policyTypes.map((pt) => ({
    id: pt.id,
    name: pt.name,
    iconName: pt.icon,
  }));

  const handleAddCategory = (name: string) => {
    createPolicyType(
      { name, icon: 'description', status: 'ACTIVE' },
      {
        onSuccess: (newType) => {
          const createdId =
            (newType as unknown as { data?: { id?: string }; id?: string })?.data?.id ??
            newType?.id;
          if (createdId) {
            setValue('policyType', createdId, { shouldValidate: true });
          }
        },
      },
    );
  };

  const handleRenameCategory = (id: string, newName: string) => {
    updatePolicyTypeMutation({ id, params: { name: newName } });
  };

  const handleSave = handleSubmit(async (data) => {
    try {
      await onSuccess(data);
      reset(emptyForm);
    } catch {
      // Mutation hook reports the API error; keep the drawer open with the user's input
    }
  });

  const handleClose = () => {
    if (isSaving) return;
    reset(emptyForm);
    onClose();
  };

  const actions = (
    <div className={styles.actions}>
      <Button variant="secondary" onClick={handleClose} type="button" disabled={isSaving}>
        Cancel
      </Button>
      <Button
        variant="primary"
        type="button"
        onClick={handleSave}
        isLoading={isSaving}
        disabled={isSaving}
      >
        {isEdit ? 'Save changes' : 'Publish policy'}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={isEdit ? 'Edit policy' : 'New policy'}
      open={open}
      onClose={handleClose}
      actions={actions}
      maxWidth="560px"
      position="right"
    >
      <form className={styles.form} onSubmit={handleSave}>
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="policy-title">
            Title <span className={styles.required}>*</span>
          </label>
          <Input
            id="policy-title"
            placeholder="e.g., Remote Work Policy"
            {...register('title')}
            error={errors.title?.message}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Category <span className={styles.required}>*</span>
          </label>
          <Controller
            name="policyType"
            control={control}
            render={({ field }) => (
              <PolicyTypeSelect
                categories={categoriesForSelect}
                value={field.value}
                onChange={(val) => field.onChange(String(val))}
                onAddCategory={handleAddCategory}
                onRenameCategory={handleRenameCategory}
                placeholder="Select category"
              />
            )}
          />
          {errors.policyType?.message && (
            <span className={styles.fieldError}>{errors.policyType.message}</span>
          )}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="policy-description">
            Short description
          </label>
          <textarea
            id="policy-description"
            className={styles.textarea}
            placeholder="One or two lines shown in the policy list"
            {...register('description')}
            rows={2}
          />
          {errors.description?.message && (
            <span className={styles.fieldError}>{errors.description.message}</span>
          )}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>
            Content <span className={styles.required}>*</span>
          </label>
          <div className={styles.editorContainer}>
            <Controller
              name="content"
              control={control}
              render={({ field }) => (
                <MarkdownEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Write the policy here..."
                  height="100%"
                />
              )}
            />
          </div>
          {errors.content?.message && (
            <span className={styles.fieldError}>{errors.content.message}</span>
          )}
          {!isEdit && <p className={styles.editorHint}>Employees can see it once you publish.</p>}
        </div>
      </form>
    </Dialog>
  );
};

export default CreatePolicyDialog;
