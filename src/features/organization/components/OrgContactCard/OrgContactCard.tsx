import React, { useState } from 'react';
import { Pencil, X, Check, Mail, Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/ui/Button/Button';
import { useUpdateOrgProfile } from '../../hooks';
import { getOrganizationId } from '../../../../utils/authUtils';
import { orgContactSchema } from '../../validation/orgProfileSchemas';

import styles from './OrgContactCard.module.scss';

import type { OrganizationProfile } from '../../types';

interface OrgContactCardProps {
  profile: OrganizationProfile;
  /** Hide the Edit button for users without edit permission */
  canEdit?: boolean;
}

type FormState = z.infer<typeof orgContactSchema>;

export const OrgContactCard: React.FC<OrgContactCardProps> = ({ profile, canEdit = true }) => {
  const [isEditing, setIsEditing] = useState(false);

  const orgId = getOrganizationId() ?? '';
  const { mutate: updateProfile, isPending } = useUpdateOrgProfile(orgId);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormState>({
    resolver: zodResolver(orgContactSchema),
    defaultValues: { email: profile.email, phone: profile.phone },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const emailValue = watch('email') ?? '';
  const phoneValue = watch('phone') ?? '';

  const handleEdit = () => {
    reset({ email: profile.email, phone: profile.phone });
    setIsEditing(true);
  };

  const onSave = (data: FormState) => {
    updateProfile(
      { profileId: profile.id, payload: { email: data.email, phone: data.phone } },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.title}>Contact info</h3>
        {canEdit && !isEditing && (
          <button className={styles.editBtn} onClick={handleEdit}>
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <form className={styles.form} onSubmit={handleSubmit(onSave)} noValidate>
          <Input
            label="Official email *"
            type="email"
            {...register('email')}
            error={errors.email?.message}
          />
          <Input
            label="Phone *"
            type="tel"
            placeholder="+91XXXXXXXXXX"
            {...register('phone')}
            error={errors.phone?.message}
          />
          <div className={styles.actions}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(false)}
              disabled={isPending}
            >
              <X size={14} /> Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !emailValue.trim() || !phoneValue.trim()}
            >
              <Check size={14} /> {isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.list}>
          <div className={styles.row}>
            <div className={styles.icon}>
              <Mail size={16} />
            </div>
            <div className={styles.content}>
              <span className={styles.label}>Official Email</span>
              <span className={styles.value}>{profile.email}</span>
            </div>
          </div>
          <div className={styles.row}>
            <div className={styles.icon}>
              <Phone size={16} />
            </div>
            <div className={styles.content}>
              <span className={styles.label}>Phone</span>
              <span className={styles.value}>{profile.phone}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
