import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Trash2 } from 'lucide-react';

import { Select, WarningModal } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { emergencyContactSchema } from '../../validation/myProfileSchemas';

import { FormActions, SectionCard } from './SectionCard';
import styles from './ProfileSections.module.scss';

import type { z } from 'zod';
import type { EmergencyContact } from '../../types/employeeType';

type EmergencyContactValues = z.infer<typeof emergencyContactSchema>;

export type EmergencyContactInput = {
  name: string;
  relation: string;
  phone: string;
  email?: string;
};

const RELATION_OPTIONS = [
  { label: 'Father', value: 'FATHER' },
  { label: 'Mother', value: 'MOTHER' },
  { label: 'Guardian', value: 'GUARDIAN' },
  { label: 'Relative', value: 'RELATIVE' },
  { label: 'Friend', value: 'FRIEND' },
];

const relationLabel = (value?: string) =>
  RELATION_OPTIONS.find((o) => o.value === value)?.label ?? value ?? '';

interface EmergencyContactsSectionProps {
  contacts: EmergencyContact[];
  canEdit: boolean;
  onAdd: (data: EmergencyContactInput) => Promise<unknown>;
  onUpdate?: (id: string, data: EmergencyContactInput) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
}

const ContactForm: React.FC<{
  initial?: EmergencyContact;
  onCancel: () => void;
  onSave: (data: EmergencyContactInput) => Promise<unknown>;
}> = ({ initial, onCancel, onSave }) => {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmergencyContactValues>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: {
      name: initial?.name ?? '',
      relation: initial?.relation ?? initial?.relationship ?? '',
      phone: initial?.phone ?? '',
      email: initial?.email ?? '',
    },
  });

  const submit = handleSubmit(async (v) => {
    try {
      await onSave({
        name: v.name,
        relation: v.relation,
        // The API wants digits only (with an optional leading +)
        phone: v.phone.replace(/[\s()-]/g, ''),
        email: v.email || undefined,
      });
      onCancel();
    } catch {
      // reported by the caller; keep the form open
    }
  });

  return (
    <form className={styles.inlineForm} onSubmit={submit} noValidate>
      <div className={styles.formRow}>
        <Input label="Name" autoFocus {...register('name')} error={errors.name?.message} />
        <Controller
          name="relation"
          control={control}
          render={({ field }) => (
            <Select
              label="Relation"
              options={RELATION_OPTIONS}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              placeholder="Select"
              error={errors.relation?.message}
            />
          )}
        />
      </div>
      <div className={styles.formRow}>
        <Input
          label="Phone"
          placeholder="+91 98765 43210"
          {...register('phone')}
          error={errors.phone?.message}
        />
        <Input
          label="Email (optional)"
          type="email"
          {...register('email')}
          error={errors.email?.message}
        />
      </div>
      <FormActions
        onCancel={onCancel}
        isSaving={isSubmitting}
        saveLabel={initial ? undefined : 'Add contact'}
      />
    </form>
  );
};

/** Emergency contacts with "+ Add", inline edit and a confirmed remove. */
export const EmergencyContactsSection: React.FC<EmergencyContactsSectionProps> = ({
  contacts,
  canEdit,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<EmergencyContact | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!toDelete || !onDelete) return;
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
      title="Emergency contacts"
      onAdd={canEdit && editing === null ? () => setEditing('new') : undefined}
    >
      {editing === 'new' && <ContactForm onCancel={() => setEditing(null)} onSave={onAdd} />}

      {contacts.length === 0 && editing !== 'new' ? (
        <p className={styles.empty}>No emergency contacts added yet.</p>
      ) : (
        <ul className={styles.list}>
          {contacts.map((c) =>
            editing === c.id && onUpdate ? (
              <li key={c.id}>
                <ContactForm
                  initial={c}
                  onCancel={() => setEditing(null)}
                  onSave={(data) => onUpdate(c.id, data)}
                />
              </li>
            ) : (
              <li key={c.id} className={styles.item}>
                <div className={styles.itemMain}>
                  <strong>{c.name}</strong>
                  <span>
                    {[relationLabel(c.relation || c.relationship), c.phone, c.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                {canEdit && (onUpdate || onDelete) && (
                  <div className={styles.itemActions}>
                    {onUpdate && (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => setEditing(c.id)}
                        aria-label={`Edit ${c.name}`}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                        onClick={() => setToDelete(c)}
                        aria-label={`Remove ${c.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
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
        title="Remove this emergency contact?"
        description={toDelete ? `${toDelete.name} will be removed from your contacts.` : ''}
        actionLabel="Remove"
        onAction={() => void confirmDelete()}
        isActionLoading={isDeleting}
      />
    </SectionCard>
  );
};
