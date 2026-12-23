import React, { useState } from 'react';
import { Pencil, X, Check, MapPin } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/ui/Button/Button';
import { useUpdateOrgProfile } from '../../hooks';
import { getOrganizationId } from '../../../../utils/authUtils';
import { orgAddressSchema } from '../../validation/orgProfileSchemas';

import styles from './OrgAddressCard.module.scss';

import type { OrganizationProfile } from '../../types';

interface OrgAddressCardProps {
  profile: OrganizationProfile;
  /** Hide the Edit button for users without edit permission */
  canEdit?: boolean;
}

type FormState = z.infer<typeof orgAddressSchema>;

const formatAddress = (profile: OrganizationProfile): string => {
  const parts = [
    profile.address,
    profile.city,
    profile.state,
    profile.zip_code,
    profile.country,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : '—';
};

export const OrgAddressCard: React.FC<OrgAddressCardProps> = ({ profile, canEdit = true }) => {
  const [isEditing, setIsEditing] = useState(false);

  const orgId = getOrganizationId() ?? '';
  const { mutate: updateProfile, isPending } = useUpdateOrgProfile(orgId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormState>({
    resolver: zodResolver(orgAddressSchema),
    defaultValues: {
      address: profile.address ?? '',
      city: profile.city ?? '',
      state: profile.state ?? '',
      zip_code: profile.zip_code ?? '',
      country: profile.country ?? '',
    },
  });

  const handleEdit = () => {
    reset({
      address: profile.address ?? '',
      city: profile.city ?? '',
      state: profile.state ?? '',
      zip_code: profile.zip_code ?? '',
      country: profile.country ?? '',
    });
    setIsEditing(true);
  };

  const onSave = (data: FormState) => {
    updateProfile(
      {
        profileId: profile.id,
        payload: {
          address: data.address || undefined,
          city: data.city || undefined,
          state: data.state || undefined,
          zip_code: data.zip_code || undefined,
          country: data.country || undefined,
        },
      },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.title}>Address</h3>
        {canEdit && !isEditing && (
          <button className={styles.editBtn} onClick={handleEdit}>
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <form className={styles.form} onSubmit={handleSubmit(onSave)} noValidate>
          <Input label="Street address" {...register('address')} error={errors.address?.message} />
          <div className={styles.row2}>
            <Input label="City" {...register('city')} error={errors.city?.message} />
            <Input label="State" {...register('state')} error={errors.state?.message} />
          </div>
          <div className={styles.row2}>
            <Input label="ZIP code" {...register('zip_code')} error={errors.zip_code?.message} />
            <Input label="Country" {...register('country')} error={errors.country?.message} />
          </div>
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
            <Button type="submit" size="sm" disabled={isPending}>
              <Check size={14} /> {isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.list}>
          <div className={styles.rowView}>
            <div className={styles.icon}>
              <MapPin size={16} />
            </div>
            <div className={styles.content}>
              <span className={styles.label}>Full Address</span>
              <span className={styles.value}>{formatAddress(profile)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
