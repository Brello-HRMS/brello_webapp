import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { useCreateWorkCustomField } from '../../hooks/useWorkProjectResources';
import { PickerMenu } from '../shared/PickerMenu';
import { FIELD_TYPE_META, WORK_COLOR_SWATCHES } from '../../utils/workMeta';

import styles from './Settings.module.scss';

import type { WorkFieldType } from '../../types/workTypes';

const FIELD_TYPES = Object.keys(FIELD_TYPE_META) as WorkFieldType[];

const slugify = (label: string) =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const fieldSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, 'Give the field a name')
      .max(100, 'Keep it under 100 characters'),
    field_type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'MULTI_SELECT', 'DATE', 'BOOLEAN', 'URL']),
    options: z.array(
      z.object({
        label: z.string().trim().max(60, 'Keep options under 60 characters'),
        color: z.string(),
      }),
    ),
    is_required: z.boolean(),
    show_on_card: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.field_type !== 'SELECT' && v.field_type !== 'MULTI_SELECT') return;
    const filled = v.options.filter((o) => o.label.trim());
    if (filled.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Add at least one option' });
      return;
    }
    const slugs = filled.map((o) => slugify(o.label));
    if (slugs.some((s) => !s)) {
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Options need letters or numbers',
      });
    } else if (new Set(slugs).size !== slugs.length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Option names must be unique' });
    }
  });

type FieldForm = z.infer<typeof fieldSchema>;

const DEFAULTS: FieldForm = {
  label: '',
  field_type: 'TEXT',
  options: [{ label: '', color: WORK_COLOR_SWATCHES[1] }],
  is_required: false,
  show_on_card: true,
};

interface AddFieldModalProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
}

export const AddFieldModal = ({ projectId, isOpen, onClose }: AddFieldModalProps) => {
  const createField = useCreateWorkCustomField(projectId);
  const { control, register, handleSubmit, reset, formState } = useForm<FieldForm>({
    resolver: zodResolver(fieldSchema),
    defaultValues: DEFAULTS,
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'options' });
  const fieldType = useWatch({ control, name: 'field_type' });
  const hasOptions = fieldType === 'SELECT' || fieldType === 'MULTI_SELECT';

  function handleClose() {
    reset(DEFAULTS);
    onClose();
  }

  function handleCreate(values: FieldForm) {
    createField.mutate(
      {
        label: values.label.trim(),
        field_type: values.field_type,
        options: hasOptions
          ? values.options
              .filter((o) => o.label.trim())
              .map((o) => ({ label: o.label.trim(), value: slugify(o.label), color: o.color }))
          : [],
        is_required: values.is_required,
        show_on_card: values.show_on_card,
      },
      { onSuccess: handleClose },
    );
  }

  const optionsError = (formState.errors.options as { message?: string } | undefined)?.message;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} className={styles.formModal}>
      <form onSubmit={handleSubmit(handleCreate)} noValidate>
        <div className={styles.dialogBody}>
          <h2 className={styles.dialogTitle}>Add custom field</h2>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Name</span>
            <input
              {...register('label')}
              className={styles.formInput}
              placeholder="e.g. Customer, Environment, Severity"
              autoFocus
              aria-invalid={!!formState.errors.label}
            />
            {formState.errors.label && (
              <span className={styles.formError} role="alert">
                {formState.errors.label.message}
              </span>
            )}
          </label>

          <label className={styles.formField}>
            <span className={styles.formLabel}>Type</span>
            <select {...register('field_type')} className={styles.formInput}>
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {FIELD_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </label>

          {hasOptions && (
            <fieldset className={styles.formField}>
              <legend className={styles.formLabel}>Options</legend>
              <div className={styles.optionList}>
                {fields.map((opt, index) => (
                  <div key={opt.id} className={styles.optionRow}>
                    <Controller
                      control={control}
                      name={`options.${index}.color`}
                      render={({ field }) => (
                        <PickerMenu
                          value={field.value}
                          ariaLabel={`Color for option ${index + 1}`}
                          options={WORK_COLOR_SWATCHES.map((c) => ({
                            value: c,
                            label: c,
                            icon: (
                              <span
                                className={styles.swatchStatic}
                                style={{ backgroundColor: c }}
                              />
                            ),
                          }))}
                          onChange={field.onChange}
                          trigger={() => (
                            <span
                              className={styles.swatchButton}
                              style={{ backgroundColor: field.value }}
                            />
                          )}
                        />
                      )}
                    />
                    <input
                      {...register(`options.${index}.label`)}
                      className={styles.formInput}
                      placeholder={`Option ${index + 1}`}
                      aria-label={`Option ${index + 1} name`}
                    />
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      aria-label={`Remove option ${index + 1}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className={styles.linkButton}
                onClick={() =>
                  append({
                    label: '',
                    color: WORK_COLOR_SWATCHES[fields.length % WORK_COLOR_SWATCHES.length],
                  })
                }
              >
                <Plus size={14} aria-hidden />
                Add option
              </button>
              {optionsError && (
                <span className={styles.formError} role="alert">
                  {optionsError}
                </span>
              )}
            </fieldset>
          )}

          <label className={styles.checkRow}>
            <input type="checkbox" className={styles.checkbox} {...register('is_required')} />
            <span>
              Required
              <span className={styles.checkHint}>
                New tasks can&apos;t be created without a value.
              </span>
            </span>
          </label>
          <label className={styles.checkRow}>
            <input type="checkbox" className={styles.checkbox} {...register('show_on_card')} />
            <span>
              Show on board cards
              <span className={styles.checkHint}>
                Displays the value on cards when it&apos;s set.
              </span>
            </span>
          </label>

          <p className={styles.smallNote}>
            Fields can&apos;t be edited after they&apos;re created — only deleted.
          </p>
        </div>
        <div className={styles.dialogFooter}>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createField.isPending}>
            Add field
          </Button>
        </div>
      </form>
    </Modal>
  );
};
