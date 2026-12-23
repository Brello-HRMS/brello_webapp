import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Trash2 } from 'lucide-react';

import { Checkbox, WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { experienceSchema, type ExperienceValues } from '../../validation/employeeSchemas';

import { FormActions, SectionCard } from './SectionCard';
import styles from './ProfileSections.module.scss';

import type { ExperienceDto, ExperienceItem } from '../../types/employeeType';

interface ExperienceSectionProps {
  items: ExperienceItem[];
  canEdit: boolean;
  onAdd: (data: ExperienceDto) => Promise<unknown>;
  onUpdate?: (id: string, data: ExperienceDto) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  title?: string;
}

const formatMonth = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

const ExperienceForm: React.FC<{
  initial?: ExperienceItem;
  onCancel: () => void;
  onSave: (dto: ExperienceDto) => Promise<unknown>;
}> = ({ initial, onCancel, onSave }) => {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ExperienceValues>({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      company: initial?.company ?? '',
      designation: initial?.designation ?? '',
      fromDate: initial?.from_date?.slice(0, 10) ?? '',
      toDate: initial?.to_date?.slice(0, 10) ?? '',
      isCurrent: initial?.is_current ?? false,
      description: initial?.description ?? '',
    },
  });
  // eslint-disable-next-line react-hooks/incompatible-library
  const isCurrent = watch('isCurrent');

  const submit = handleSubmit(async (v) => {
    try {
      await onSave({
        company: v.company,
        designation: v.designation,
        fromDate: v.fromDate,
        // The API rejects an empty end date
        toDate: v.isCurrent || !v.toDate ? undefined : v.toDate,
        isCurrent: v.isCurrent,
        description: v.description || undefined,
      });
      onCancel();
    } catch {
      // reported by the caller
    }
  });

  return (
    <form className={`${styles.form} ${styles.inlineForm}`} onSubmit={submit} noValidate>
      <div className={styles.formRow}>
        <Input
          label="Company"
          required
          autoFocus
          {...register('company')}
          error={errors.company?.message}
        />
        <Input
          label="Designation"
          required
          {...register('designation')}
          error={errors.designation?.message}
        />
      </div>
      <div className={styles.formRow}>
        <Controller
          name="fromDate"
          control={control}
          render={({ field }) => (
            <DatePicker
              label="Start date"
              required
              value={field.value}
              onChange={field.onChange}
              error={errors.fromDate?.message}
            />
          )}
        />
        {!isCurrent && (
          <Controller
            name="toDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="End date"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.toDate?.message}
              />
            )}
          />
        )}
      </div>
      <Controller
        name="isCurrent"
        control={control}
        render={({ field }) => (
          <Checkbox
            checked={field.value}
            onChange={(e) => field.onChange(e.target.checked)}
            label="Currently works here"
          />
        )}
      />
      <div>
        <label className={styles.fieldLabel} htmlFor="experience-description">
          Description (optional)
        </label>
        <textarea
          id="experience-description"
          className={styles.textarea}
          {...register('description')}
        />
        {errors.description && <p className={styles.fieldError}>{errors.description.message}</p>}
      </div>
      <FormActions onCancel={onCancel} isSaving={isSubmitting} />
    </form>
  );
};

/** Work history with "+ Add", inline edit and a confirmed delete. */
export const ExperienceSection: React.FC<ExperienceSectionProps> = ({
  items,
  canEdit,
  onAdd,
  onUpdate,
  onDelete,
  title = 'Experience',
}) => {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<ExperienceItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(toDelete.id);
      setToDelete(null);
    } catch {
      // reported by the caller
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <SectionCard
      title={title}
      onAdd={canEdit && editing === null ? () => setEditing('new') : undefined}
    >
      {editing === 'new' && <ExperienceForm onCancel={() => setEditing(null)} onSave={onAdd} />}

      {items.length === 0 && editing !== 'new' ? (
        <p className={styles.empty}>No experience added yet.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) =>
            editing === item.id && onUpdate ? (
              <li key={item.id}>
                <ExperienceForm
                  initial={item}
                  onCancel={() => setEditing(null)}
                  onSave={(dto) => onUpdate(item.id, dto)}
                />
              </li>
            ) : (
              <li key={item.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <strong>
                    {item.designation} · {item.company}
                  </strong>
                  <span>
                    {formatMonth(item.from_date)} –{' '}
                    {item.is_current ? 'Present' : formatMonth(item.to_date) || '—'}
                  </span>
                  {item.description && <p className={styles.itemDescription}>{item.description}</p>}
                </div>
                {canEdit && (
                  <div className={styles.itemActions}>
                    {onUpdate && (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => setEditing(item.id)}
                        aria-label={`Edit ${item.company}`}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                      onClick={() => setToDelete(item)}
                      aria-label={`Delete ${item.company}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}

      <WarningModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this experience?"
        description={
          toDelete ? `${toDelete.designation} at ${toDelete.company} will be removed.` : ''
        }
        actionLabel="Delete"
        onAction={() => void confirmDelete()}
        isActionLoading={isDeleting}
      />
    </SectionCard>
  );
};
