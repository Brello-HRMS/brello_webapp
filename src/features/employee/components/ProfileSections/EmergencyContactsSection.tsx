import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Select } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { emergencyContactSchema } from '../../validation/myProfileSchemas';

import { FormActions, SectionCard } from './SectionCard';
import styles from './ProfileSections.module.scss';

import type { z } from 'zod';
import type { EmergencyContact } from '../../types/employeeType';

type EmergencyContactValues = z.infer<typeof emergencyContactSchema>;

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
  onAdd: (data: {
    name: string;
    relation: string;
    phone: string;
    email?: string;
  }) => Promise<unknown>;
}

/** Emergency contacts with the add form behind "+ Add". */
export const EmergencyContactsSection: React.FC<EmergencyContactsSectionProps> = ({
  contacts,
  canEdit,
  onAdd,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EmergencyContactValues>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: { name: '', relation: '', phone: '', email: '' },
  });

  const close = () => {
    reset();
    setIsAdding(false);
  };

  const submit = handleSubmit(async (v) => {
    try {
      await onAdd({
        name: v.name,
        relation: v.relation,
        phone: v.phone,
        email: v.email || undefined,
      });
      close();
    } catch {
      // reported by the caller; keep the form open
    }
  });

  return (
    <SectionCard
      title="Emergency contacts"
      onAdd={canEdit && !isAdding ? () => setIsAdding(true) : undefined}
    >
      {isAdding && (
        <form className={styles.inlineForm} onSubmit={submit} noValidate>
          <div className={styles.formRow}>
            <Input label="Name" {...register('name')} error={errors.name?.message} />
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
          <FormActions onCancel={close} isSaving={isSubmitting} saveLabel="Add contact" />
        </form>
      )}

      {contacts.length === 0 && !isAdding ? (
        <p className={styles.empty}>No emergency contacts added yet.</p>
      ) : (
        <ul className={styles.list}>
          {contacts.map((c) => (
            <li key={c.id} className={styles.item}>
              <div className={styles.itemMain}>
                <strong>{c.name}</strong>
                <span>
                  {[relationLabel(c.relation || c.relationship), c.phone, c.email]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
};
