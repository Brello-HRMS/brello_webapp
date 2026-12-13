import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Code2,
  Megaphone,
  Users,
  Paintbrush,
  Headphones,
  TrendingUp,
  FileText,
  Banknote,
  ShieldCheck,
  Calendar,
  BookOpen,
  Globe,
} from 'lucide-react';

import { Dialog, Button, MarkdownEditor } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { PolicyTypeSelect } from '../PolicyTypeSelect/PolicyTypeSelect';
import { usePolicyTypes } from '../../hooks/usePolicyTypes';
import { useCreatePolicyType } from '../../hooks/useCreatePolicyType';
import { useUpdatePolicyType } from '../../hooks/useUpdatePolicyType';
import { policyStep1Schema, policyStep2Schema } from '../../validation/policySchemas';

import styles from './CreatePolicyDialog.module.scss';

import type { PolicyFormData } from '../../types/policyType';

interface CreatePolicyDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (policy: PolicyFormData) => Promise<void> | void;
  isSaving?: boolean;
}

// Icon picker — matches Figma "Policy icon" grid (icon + background color)
const POLICY_ICONS = [
  { id: 'code', icon: <Code2 size={18} />, bg: '#ede9fe', color: '#7c3aed' },
  { id: 'megaphone', icon: <Megaphone size={18} />, bg: '#dcfce7', color: '#16a34a' },
  { id: 'users', icon: <Users size={18} />, bg: '#ffedd5', color: '#ea580c' },
  { id: 'brush', icon: <Paintbrush size={18} />, bg: '#ede9fe', color: '#7c3aed' },
  { id: 'headphone', icon: <Headphones size={18} />, bg: '#fee2e2', color: '#dc2626' },
  { id: 'trending', icon: <TrendingUp size={18} />, bg: '#fef9c3', color: '#ca8a04' },
  { id: 'file', icon: <FileText size={18} />, bg: '#dbeafe', color: '#2563eb' },
  { id: 'banknote', icon: <Banknote size={18} />, bg: '#fee2e2', color: '#dc2626' },
  { id: 'shield', icon: <ShieldCheck size={18} />, bg: '#dcfce7', color: '#16a34a' },
  { id: 'calendar', icon: <Calendar size={18} />, bg: '#e0f2fe', color: '#0284c7' },
  { id: 'book', icon: <BookOpen size={18} />, bg: '#fce7f3', color: '#db2777' },
  { id: 'globe', icon: <Globe size={18} />, bg: '#dbeafe', color: '#2563eb' },
];

const initialForm: PolicyFormData = {
  title: '',
  description: '',
  policyType: '',
  sortBy: '',
  iconColor: POLICY_ICONS[0].id,
  content: '',
};

export const CreatePolicyDialog: React.FC<CreatePolicyDialogProps> = ({
  open,
  onClose,
  onSuccess,
  isSaving = false,
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors },
  } = useForm<PolicyFormData>({
    resolver: zodResolver(
      (step === 1 ? policyStep1Schema : policyStep2Schema) as typeof policyStep1Schema,
    ) as never,
    defaultValues: initialForm,
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const titleValue = watch('title');
  const policyTypeValue = watch('policyType');
  const iconColorValue = watch('iconColor');

  const resetForm = () => {
    setStep(1);
    reset(initialForm);
  };

  const { data: policyTypes = [] } = usePolicyTypes();
  const { mutate: createPolicyType } = useCreatePolicyType();
  const { mutate: updatePolicyTypeMutation } = useUpdatePolicyType();

  // Map PolicyType[] to the shape PolicyTypeSelect expects
  const categoriesForSelect = policyTypes.map((pt) => ({
    id: pt.id,
    name: pt.name,
    iconName: pt.icon, // API field 'icon' used as iconName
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

  const handleContinueStep1 = handleSubmit((data) => {
    setValue('title', data.title);
    setValue('description', data.description);
    setValue('policyType', data.policyType);
    setStep(2);
  });

  const handleSaveAndPublish = handleSubmit(async (data) => {
    try {
      await onSuccess({ ...getValues(), content: data.content });
      resetForm();
    } catch {
      // Mutation hook reports API error; keep modal state intact
    }
  });

  const handleClose = () => {
    if (isSaving) return;
    resetForm();
    onClose();
  };

  const step1Actions = (
    <div className={styles.actions}>
      <Button variant="secondary" onClick={handleClose} type="button">
        Cancel
      </Button>
      <Button
        variant="primary"
        type="button"
        onClick={handleContinueStep1}
        disabled={!titleValue?.trim() || !policyTypeValue}
      >
        Continue to content
      </Button>
    </div>
  );

  const step2Actions = (
    <div className={styles.actions}>
      <Button variant="secondary" type="button" onClick={() => setStep(1)} disabled={isSaving}>
        Back
      </Button>
      <Button
        variant="primary"
        type="button"
        onClick={handleSaveAndPublish}
        isLoading={isSaving}
        disabled={isSaving}
      >
        Save &amp; Publish
      </Button>
    </div>
  );

  return (
    <Dialog
      title={step === 1 ? 'Create Policy' : 'Content'}
      open={open}
      onClose={handleClose}
      actions={step === 1 ? step1Actions : step2Actions}
      maxWidth="440px"
      position="right"
    >
      {/* ─── STEP 1 ─── */}
      {step === 1 && (
        <form className={styles.form} onSubmit={handleContinueStep1}>
          {/* Policy Title */}
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Policy Title <span className={styles.required}>*</span>
            </label>
            <Input
              placeholder="e.g., Remote Work Policy"
              {...register('title')}
              error={errors.title?.message}
              required
            />
          </div>

          {/* Description — textarea */}
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Description <span className={styles.required}>*</span>
            </label>
            <textarea
              className={styles.textarea}
              placeholder="Briefly describe the purpose and scope of this policy..."
              {...register('description')}
              rows={4}
            />
            {errors.description?.message && (
              <span style={{ color: 'var(--color-error, #ef4444)', fontSize: '12px' }}>
                {errors.description.message}
              </span>
            )}
          </div>

          {/* Policy Type — Notion-style dropdown */}
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Policy Type <span className={styles.required}>*</span>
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
                  placeholder="Select policy type"
                />
              )}
            />
            {errors.policyType?.message && (
              <span style={{ color: 'var(--color-error, #ef4444)', fontSize: '12px' }}>
                {errors.policyType.message}
              </span>
            )}
          </div>

          {/* Policy Icon — lucide icons in colored squares */}
          <div className={styles.formGroup}>
            <label className={styles.label}>
              Policy icon <span className={styles.required}>*</span>
            </label>
            <div className={styles.iconGrid}>
              {POLICY_ICONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.iconBtn} ${iconColorValue === item.id ? styles.selectedIcon : ''}`}
                  style={
                    iconColorValue === item.id
                      ? { backgroundColor: item.bg, color: item.color, borderColor: item.color }
                      : { backgroundColor: item.bg, color: item.color }
                  }
                  onClick={() => setValue('iconColor', item.id)}
                  aria-label={item.id}
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>

          <p className={styles.stepNote}>Step 1/2</p>
        </form>
      )}

      {/* ─── STEP 2 ─── */}
      {step === 2 && (
        <div className={styles.editorContainer}>
          <Controller
            name="content"
            control={control}
            render={({ field }) => (
              <MarkdownEditor
                value={field.value}
                onChange={field.onChange}
                placeholder="Start writing your policy content here..."
                height="100%"
              />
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
          <p className={styles.editorHint}>Visible to employees after saving</p>
        </div>
      )}
    </Dialog>
  );
};

export default CreatePolicyDialog;
