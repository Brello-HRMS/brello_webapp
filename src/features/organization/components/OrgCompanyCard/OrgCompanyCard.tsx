import React, { useState } from 'react';
import { Pencil, X, Check, Building2, FileText, Hash, Globe } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/ui/Select/Select';
import { Button } from '../../../../components/ui/Button/Button';
import { useIndustryTypes } from '../../../auth/api/useIndustryTypes';
import { useUpdateOrgProfile } from '../../hooks';
import { getOrganizationId } from '../../../../utils/authUtils';
import { orgCompanySchema } from '../../validation/orgProfileSchemas';

import styles from './OrgCompanyCard.module.scss';

import type { OrganizationProfile } from '../../types';

interface OrgCompanyCardProps {
  profile: OrganizationProfile;
  /** Hide the Edit button for users without edit permission */
  canEdit?: boolean;
}

type FormState = z.infer<typeof orgCompanySchema>;

export const OrgCompanyCard: React.FC<OrgCompanyCardProps> = ({ profile, canEdit = true }) => {
  const [isEditing, setIsEditing] = useState(false);

  const orgId = getOrganizationId() ?? '';
  const { mutate: updateProfile, isPending } = useUpdateOrgProfile(orgId);
  const { data: industryTypesRes } = useIndustryTypes();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormState>({
    resolver: zodResolver(orgCompanySchema),
    defaultValues: {
      name: profile.name,
      registration_no: profile.registration_no,
      gst_no: profile.gst_no ?? '',
      domain: profile.domain ?? '',
      industry_type_id: profile.industry_type_id ?? '',
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const nameValue = watch('name') ?? '';
  const regValue = watch('registration_no') ?? '';

  const industryOptions = [
    { value: '', label: 'Select industry' },
    ...(industryTypesRes?.data ?? []).map((it) => ({ value: it.id, label: it.name })),
  ];

  const handleEdit = () => {
    reset({
      name: profile.name,
      registration_no: profile.registration_no,
      gst_no: profile.gst_no ?? '',
      domain: profile.domain ?? '',
      industry_type_id: profile.industry_type_id ?? '',
    });
    setIsEditing(true);
  };

  const onSave = (data: FormState) => {
    updateProfile(
      {
        profileId: profile.id,
        payload: {
          name: data.name,
          registration_no: data.registration_no,
          gst_no: data.gst_no || undefined,
          domain: data.domain || undefined,
          industry_type_id: data.industry_type_id || null,
        },
      },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  const rows = [
    { icon: <Building2 size={16} />, label: 'Legal name', value: profile.name },
    {
      icon: <FileText size={16} />,
      label: 'Registration no.',
      value: profile.registration_no || '—',
    },
    { icon: <Hash size={16} />, label: 'GST number', value: profile.gst_no || '—' },
    { icon: <Globe size={16} />, label: 'Website', value: profile.domain || '—' },
    {
      icon: <Building2 size={16} />,
      label: 'Industry',
      value: profile.industry_type?.name || '—',
    },
  ];

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.title}>Company details</h3>
        {canEdit && !isEditing && (
          <button className={styles.editBtn} onClick={handleEdit}>
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>

      {isEditing ? (
        <form className={styles.form} onSubmit={handleSubmit(onSave)} noValidate>
          <Input label="Legal name *" {...register('name')} error={errors.name?.message} />
          <Input
            label="Registration no. *"
            {...register('registration_no')}
            error={errors.registration_no?.message}
          />
          <Input label="GST number" {...register('gst_no')} error={errors.gst_no?.message} />
          <Input
            label="Website"
            placeholder="https://example.com"
            {...register('domain')}
            error={errors.domain?.message}
          />
          <Select label="Industry" options={industryOptions} {...register('industry_type_id')} />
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
              disabled={isPending || !nameValue.trim() || !regValue.trim()}
            >
              <Check size={14} /> {isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      ) : (
        <div className={styles.list}>
          {rows.map((row) => (
            <div key={row.label} className={styles.row}>
              <div className={styles.icon}>{row.icon}</div>
              <div className={styles.content}>
                <span className={styles.label}>{row.label}</span>
                <span className={styles.value}>{row.value}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
