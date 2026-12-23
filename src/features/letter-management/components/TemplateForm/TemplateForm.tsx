import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, List, Pilcrow, Trash2 } from 'lucide-react';

import { Button, Checkbox, Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { InsertVariableDropdown } from '../InsertVariableDropdown/InsertVariableDropdown';
import { letterTemplateSchema } from '../../validation/letterSchemas';
import { useLetterCategories } from '../../hooks/useLetterCategories';
import { useSignatories } from '../../hooks/useSignatories';
import {
  useCreateLetterTemplate,
  usePublishLetterTemplate,
  useUpdateLetterTemplate,
} from '../../hooks/useLetterTemplates';
import { templateBlocks } from '../../utils/letterBlocks';
import {
  LETTER_TEMPLATE_TYPE_LABELS,
  type LetterBlock,
  type LetterBlockType,
  type LetterTemplate,
  type LetterTemplateType,
} from '../../types/letterTypes';

import styles from './TemplateForm.module.scss';

import type { LetterTemplateFormInput } from '../../validation/letterSchemas';

const TEMPLATE_TYPE_OPTIONS = (
  Object.entries(LETTER_TEMPLATE_TYPE_LABELS) as [LetterTemplateType, string][]
).map(([value, label]) => ({ value, label }));

export interface TemplateFormProps {
  template?: LetterTemplate;
  onSaved?: (template: LetterTemplate) => void;
  // Optional hook for the surrounding page to get live-as-you-type form values
  // (used to drive TemplateLivePreview without lifting the whole useForm()
  // instance out of this component — see TemplateEditorPage).
  onValuesChange?: (values: LetterTemplateFormInput) => void;
}

const buildDefaultValues = (template?: LetterTemplate): LetterTemplateFormInput => ({
  category_id: template?.category_id || '',
  name: template?.name || '',
  template_type: template?.template_type || '',
  heading: template?.heading || '',
  blocks: template ? templateBlocks(template).map((b) => ({ ...b })) : [],
  include_salary_table: template?.include_salary_table || false,
  signatory_id: template?.signatory_id || '',
});

export const TemplateForm: React.FC<TemplateFormProps> = ({
  template,
  onSaved,
  onValuesChange,
}) => {
  const isEdit = !!template;

  const { data: categoriesResponse } = useLetterCategories();
  const { data: signatoriesResponse } = useSignatories();

  const categoryOptions = (categoriesResponse?.data || [])
    .filter((category) => category.status !== 'ARCHIVED')
    .map((category) => ({ label: category.name, value: category.id }));

  const signatoryOptions = (signatoriesResponse?.data || [])
    .filter((signatory) => signatory.status !== 'ARCHIVED')
    .map((signatory) => ({
      label: `${signatory.name} (${signatory.designation})`,
      value: signatory.id,
    }));

  const { mutate: createTemplate, isPending: isCreating } = useCreateLetterTemplate();
  const { mutate: updateTemplate, isPending: isUpdating } = useUpdateLetterTemplate();
  const { mutate: publishTemplate, isPending: isPublishing } = usePublishLetterTemplate();
  const isPending = isCreating || isUpdating || isPublishing;
  // Set by the "Save & publish" button right before the form submits.
  const publishAfterSaveRef = useRef(false);
  const canPublish = !template || template.template_status === 'DRAFT';
  const categoriesLoaded = !!categoriesResponse;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<LetterTemplateFormInput>({
    resolver: zodResolver(letterTemplateSchema),
    defaultValues: buildDefaultValues(template),
  });

  useEffect(() => {
    reset(buildDefaultValues(template));
    // Only re-sync when switching which template is being edited, not on every
    // template object identity change (e.g. after a save's cache refetch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template?.id]);

  const blocks = (useWatch({ control, name: 'blocks' }) || []) as LetterBlock[];
  const watchedValues = useWatch({ control });

  useEffect(() => {
    onValuesChange?.(watchedValues as LetterTemplateFormInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(watchedValues)]);

  const setBlocks = (next: LetterBlock[]) =>
    setValue('blocks', next, { shouldDirty: true, shouldValidate: !!errors.blocks });

  const handleHeadingInsert = (key: string) => {
    const current = getValues('heading') || '';
    setValue('heading', `${current}{{${key}}}`, { shouldDirty: true });
  };

  const handleBlockInsert = (index: number, key: string) =>
    setBlocks(
      blocks.map((b, i) => (i === index ? { ...b, text: `${b.text || ''}{{${key}}}` } : b)),
    );

  const addBlock = (type: LetterBlockType) => setBlocks([...blocks, { type, text: '' }]);

  const removeBlock = (index: number) => setBlocks(blocks.filter((_, i) => i !== index));

  /** Switches one block between paragraph and bullet, keeping its text and position. */
  const toggleBlockType = (index: number) =>
    setBlocks(
      blocks.map((b, i) =>
        i === index ? { ...b, type: b.type === 'paragraph' ? 'bullet' : 'paragraph' } : b,
      ),
    );

  /** Moves a block up (-1) or down (+1). */
  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    setBlocks(next);
  };

  // Note: RHF's handleSubmit types the callback argument as the form's input
  // type (LetterTemplateFormInput), not the zod resolver's output type — the
  // resolver still runs validation/defaulting at submit time, this annotation
  // just matches what handleSubmit actually hands us.
  const onSubmit = (data: LetterTemplateFormInput) => {
    const payload = {
      category_id: data.category_id,
      name: data.name,
      template_type: data.template_type || undefined,
      heading: data.heading || undefined,
      // The server stores this order and derives paragraphs/bullet_list from it.
      blocks: (data.blocks || [])
        .filter((b) => b.text.trim() !== '')
        .map((b) => ({ type: b.type, text: b.text })),
      include_salary_table: data.include_salary_table,
      signatory_id: data.signatory_id || undefined,
    };

    const shouldPublish = publishAfterSaveRef.current;
    publishAfterSaveRef.current = false;
    const afterSave = (saved: LetterTemplate) => {
      if (!shouldPublish) {
        onSaved?.(saved);
        return;
      }
      publishTemplate(saved.id, {
        onSuccess: (response) => onSaved?.(response.data),
        // Saved but not published — still hand it back so the page moves on.
        onError: () => onSaved?.(saved),
      });
    };

    if (isEdit && template) {
      updateTemplate(
        { id: template.id, params: payload },
        { onSuccess: (response) => afterSave(response.data) },
      );
    } else {
      createTemplate(payload, { onSuccess: (response) => afterSave(response.data) });
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      <div className={styles.formGroup}>
        <Controller
          name="category_id"
          control={control}
          render={({ field }) => (
            <Select
              label="Category"
              required
              placeholder="Select a category"
              options={categoryOptions}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              error={errors.category_id?.message}
            />
          )}
        />
        {categoriesLoaded && categoryOptions.length === 0 && (
          <p className={styles.mutedText}>
            No categories yet.{' '}
            <Link to="/letter-management/setup?tab=categories">Create a category</Link>
          </p>
        )}
      </div>

      <div className={styles.formGroup}>
        <Controller
          name="template_type"
          control={control}
          render={({ field }) => (
            <Select
              label="Used for"
              placeholder="Work it out from the category"
              options={TEMPLATE_TYPE_OPTIONS}
              value={field.value ?? ''}
              onChange={(val) => field.onChange(String(val))}
            />
          )}
        />
        <p className={styles.mutedText}>
          “Offer letter” templates are the ones offered when you create an offer.
        </p>
      </div>

      <div className={styles.formGroup}>
        <Input
          label="Template name"
          required
          placeholder="e.g., Standard Offer Letter"
          {...register('name')}
          error={errors.name?.message}
        />
      </div>

      <div className={styles.formGroup}>
        <div className={styles.labelRow}>
          <label className={styles.label}>Heading</label>
          <InsertVariableDropdown onInsert={handleHeadingInsert} />
        </div>
        <Input
          placeholder="e.g., Offer of Employment"
          {...register('heading')}
          error={errors.heading?.message}
        />
      </div>

      <div className={styles.formGroup}>
        <div className={styles.labelRow}>
          <label className={styles.label}>Letter body</label>
        </div>
        {blocks.length === 0 && (
          <p className={styles.mutedText}>
            Add paragraphs and bullet points in the order they should appear.
          </p>
        )}
        {blocks.map((block, index) => {
          const kind = block.type === 'bullet' ? 'bullet' : 'paragraph';
          return (
            <div
              key={index}
              className={`${styles.repeatableRow} ${kind === 'bullet' ? styles.bulletRow : ''}`}
            >
              <div className={styles.repeatableRowHeader}>
                <button
                  type="button"
                  className={styles.blockTypeToggle}
                  onClick={() => toggleBlockType(index)}
                  title={kind === 'bullet' ? 'Make this a paragraph' : 'Make this a bullet point'}
                  aria-label={`Block ${index + 1}: ${kind}. Switch to ${
                    kind === 'bullet' ? 'paragraph' : 'bullet point'
                  }`}
                >
                  {kind === 'bullet' ? <List size={13} /> : <Pilcrow size={13} />}
                  {kind === 'bullet' ? 'Bullet point' : 'Paragraph'}
                </button>
                <div className={styles.rowActions}>
                  <InsertVariableDropdown onInsert={(key) => handleBlockInsert(index, key)} />
                  <ReorderButtons
                    index={index}
                    count={blocks.length}
                    label={kind}
                    onMove={(direction) => moveBlock(index, direction)}
                  />
                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => removeBlock(index)}
                    title={`Remove ${kind}`}
                    aria-label={`Remove block ${index + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <TextArea
                value={block.text}
                aria-label={`Block ${index + 1} text`}
                onChange={(e) =>
                  setBlocks(
                    blocks.map((b, i) => (i === index ? { ...b, text: e.target.value } : b)),
                  )
                }
              />
            </div>
          );
        })}
        <div className={styles.addBlockRow}>
          <Button type="button" variant="secondary" size="sm" onClick={() => addBlock('paragraph')}>
            <Pilcrow size={14} />
            Add paragraph
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => addBlock('bullet')}>
            <List size={14} />
            Add bullet point
          </Button>
        </div>
        {errors.blocks?.message && <p className={styles.errorText}>{errors.blocks.message}</p>}
      </div>

      <div className={styles.formGroup}>
        <Controller
          name="include_salary_table"
          control={control}
          render={({ field }) => (
            <Checkbox
              label="Include salary table"
              checked={!!field.value}
              onChange={(e) => field.onChange(e.target.checked)}
            />
          )}
        />
      </div>

      <div className={styles.formGroup}>
        <Controller
          name="signatory_id"
          control={control}
          render={({ field }) => (
            <Select
              label="Signatory"
              placeholder="Select a signatory (optional)"
              options={signatoryOptions}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              error={errors.signatory_id?.message}
            />
          )}
        />
      </div>

      <div className={styles.formActions}>
        <Button
          type="submit"
          variant={canPublish ? 'secondary' : 'primary'}
          isLoading={isPending && !publishAfterSaveRef.current}
          disabled={isPending}
          onClick={() => {
            publishAfterSaveRef.current = false;
          }}
        >
          {isEdit ? 'Save changes' : 'Save as draft'}
        </Button>
        {canPublish && (
          <Button
            type="submit"
            variant="primary"
            disabled={isPending}
            onClick={() => {
              publishAfterSaveRef.current = true;
            }}
          >
            Save &amp; publish
          </Button>
        )}
      </div>
    </form>
  );
};

const ReorderButtons = ({
  index,
  count,
  label,
  onMove,
}: {
  index: number;
  count: number;
  label: string;
  onMove: (direction: -1 | 1) => void;
}) => (
  <>
    <button
      type="button"
      className={styles.moveButton}
      onClick={() => onMove(-1)}
      disabled={index === 0}
      title={`Move ${label} up`}
      aria-label={`Move ${label} ${index + 1} up`}
    >
      <ArrowUp size={14} />
    </button>
    <button
      type="button"
      className={styles.moveButton}
      onClick={() => onMove(1)}
      disabled={index === count - 1}
      title={`Move ${label} down`}
      aria-label={`Move ${label} ${index + 1} down`}
    >
      <ArrowDown size={14} />
    </button>
  </>
);
