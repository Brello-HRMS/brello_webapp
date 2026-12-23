import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Trash2 } from 'lucide-react';

import { WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import {
  completionDateForYear,
  educationSchema,
  type EducationValues,
} from '../../validation/employeeSchemas';

import { FormActions, SectionCard } from './SectionCard';
import styles from './ProfileSections.module.scss';

import type { EducationDto, EducationItem } from '../../types/employeeType';

interface EducationSectionProps {
  items: EducationItem[];
  canEdit: boolean;
  onAdd: (data: EducationDto) => Promise<unknown>;
  /** Omit when the API has no update for this profile */
  onUpdate?: (id: string, data: EducationDto) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  title?: string;
}

const yearOf = (item: EducationItem) =>
  item.completion_year || (item.completion_date ? item.completion_date.slice(0, 4) : '');

const EducationForm: React.FC<{
  initial?: EducationItem;
  onCancel: () => void;
  onSave: (dto: EducationDto) => Promise<unknown>;
}> = ({ initial, onCancel, onSave }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EducationValues>({
    resolver: zodResolver(educationSchema),
    defaultValues: {
      schoolName: initial?.school_name ?? '',
      degree: initial?.degree ?? '',
      fieldOfStudy: initial?.field_of_study ?? '',
      completionYear: initial ? yearOf(initial) : '',
    },
  });

  const submit = handleSubmit(async (v) => {
    try {
      await onSave({
        schoolName: v.schoolName,
        degree: v.degree,
        fieldOfStudy: v.fieldOfStudy,
        completionYear: v.completionYear,
        completionDate: completionDateForYear(v.completionYear, initial?.completion_date),
      });
      onCancel();
    } catch {
      // The caller reports the error; keep the form open
    }
  });

  return (
    <form className={`${styles.form} ${styles.inlineForm}`} onSubmit={submit} noValidate>
      <Input
        label="School or university"
        required
        autoFocus
        {...register('schoolName')}
        error={errors.schoolName?.message}
      />
      <div className={styles.formRow}>
        <Input
          label="Degree"
          required
          placeholder="e.g. B.Tech"
          {...register('degree')}
          error={errors.degree?.message}
        />
        <Input
          label="Field of study"
          required
          placeholder="e.g. Computer science"
          {...register('fieldOfStudy')}
          error={errors.fieldOfStudy?.message}
        />
      </div>
      <Input
        label="Year completed"
        required
        inputMode="numeric"
        placeholder="YYYY"
        maxLength={4}
        {...register('completionYear')}
        error={errors.completionYear?.message}
      />
      <FormActions onCancel={onCancel} isSaving={isSubmitting} />
    </form>
  );
};

/** Education list with "+ Add", inline edit and a confirmed delete. */
export const EducationSection: React.FC<EducationSectionProps> = ({
  items,
  canEdit,
  onAdd,
  onUpdate,
  onDelete,
  title = 'Education',
}) => {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<EducationItem | null>(null);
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
      {editing === 'new' && <EducationForm onCancel={() => setEditing(null)} onSave={onAdd} />}

      {items.length === 0 && editing !== 'new' ? (
        <p className={styles.empty}>No education added yet.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) =>
            editing === item.id && onUpdate ? (
              <li key={item.id}>
                <EducationForm
                  initial={item}
                  onCancel={() => setEditing(null)}
                  onSave={(dto) => onUpdate(item.id, dto)}
                />
              </li>
            ) : (
              <li key={item.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <strong>
                    {item.degree}
                    {item.field_of_study ? ` in ${item.field_of_study}` : ''}
                  </strong>
                  <span>
                    {item.school_name}
                    {yearOf(item) ? ` · ${yearOf(item)}` : ''}
                  </span>
                </div>
                {canEdit && (
                  <div className={styles.itemActions}>
                    {onUpdate && (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => setEditing(item.id)}
                        aria-label={`Edit ${item.degree}`}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                      onClick={() => setToDelete(item)}
                      aria-label={`Delete ${item.degree}`}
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
        title="Delete this education?"
        description={
          toDelete ? `${toDelete.degree} at ${toDelete.school_name} will be removed.` : ''
        }
        actionLabel="Delete"
        onAction={() => void confirmDelete()}
        isActionLoading={isDeleting}
      />
    </SectionCard>
  );
};
