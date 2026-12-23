import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Loader } from '../../../../components/common/Loader/Loader';
import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/common/Button/Button';
import { Input } from '../../../../components/ui/Input/Input';
import { EMAIL_REGEX, GSTIN_REGEX } from '../../../../utils/validation';
import { useBillingProfile, useUpsertBillingProfile } from '../../hooks';

import styles from './BillingProfileModal.module.scss';

const billingProfileSchema = z.object({
  legal_business_name: z
    .string()
    .trim()
    .max(150, 'Business name must be at most 150 characters')
    .optional(),
  gst_number: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => !v || GSTIN_REGEX.test(v),
      'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)',
    )
    .optional(),
  billing_email: z
    .string()
    .trim()
    .refine((v) => !v || EMAIL_REGEX.test(v), 'Enter a valid billing email')
    .optional(),
  billing_address: z.string().trim().max(300, 'Address must be at most 300 characters').optional(),
  state: z.string().trim().max(100, 'State must be at most 100 characters').optional(),
  pincode: z
    .string()
    .trim()
    .refine((v) => !v || /^\d{6}$/.test(v), 'Enter a valid 6-digit pincode')
    .optional(),
  country: z.string().trim().max(100, 'Country is too long').optional(),
});

type BillingProfileFormValues = z.infer<typeof billingProfileSchema>;

interface BillingProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called after a successful save, e.g. to continue a payment */
  onSaved?: () => void;
  /** Optional line shown under the title */
  intro?: string;
  submitLabel?: string;
}

/**
 * Modal for viewing and updating organization billing/GST profile details.
 */
export const BillingProfileModal: React.FC<BillingProfileModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  intro,
  submitLabel = 'Save profile',
}) => {
  const { data: profileRes, isLoading: isProfileLoading } = useBillingProfile(isOpen);
  const { mutate: saveProfile, isPending: isSavingProfile } = useUpsertBillingProfile();

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm<BillingProfileFormValues>({
    resolver: zodResolver(billingProfileSchema),
    values: {
      legal_business_name: profileRes?.data?.legal_business_name ?? '',
      gst_number: profileRes?.data?.gst_number ?? '',
      billing_address: profileRes?.data?.billing_address ?? '',
      state: profileRes?.data?.state ?? '',
      country: profileRes?.data?.country ?? '',
      pincode: profileRes?.data?.pincode ?? '',
      billing_email: profileRes?.data?.billing_email ?? '',
    },
  });

  useEffect(() => {
    if (!isOpen) {
      resetProfile();
    }
  }, [isOpen, resetProfile]);

  const handleClose = () => {
    resetProfile();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseIcon={true}>
      <div className={styles.body}>
        <h3 className={styles.title}>Billing profile</h3>
        {intro && <p className={styles.intro}>{intro}</p>}
        {isProfileLoading ? (
          <div className={styles.loading}>
            <Loader size="sm" />
          </div>
        ) : (
          <form
            noValidate
            onSubmit={handleProfileSubmit((data) => {
              saveProfile(
                {
                  legal_business_name: data.legal_business_name || undefined,
                  gst_number: data.gst_number || undefined,
                  billing_email: data.billing_email || undefined,
                  billing_address: data.billing_address || undefined,
                  state: data.state || undefined,
                  pincode: data.pincode || undefined,
                  country: data.country || undefined,
                },
                {
                  onSuccess: () => {
                    if (onSaved) onSaved();
                    else onClose();
                  },
                },
              );
            })}
            className={styles.form}
          >
            <Input
              label="Legal business name"
              {...registerProfile('legal_business_name')}
              error={profileErrors.legal_business_name?.message}
            />
            <Input
              label="GSTIN"
              {...registerProfile('gst_number')}
              error={profileErrors.gst_number?.message}
            />
            <Input
              label="Billing email"
              type="email"
              {...registerProfile('billing_email')}
              error={profileErrors.billing_email?.message}
            />
            <Input
              label="Billing address"
              {...registerProfile('billing_address')}
              error={profileErrors.billing_address?.message}
            />
            <div className={styles.row}>
              <Input
                label="State"
                {...registerProfile('state')}
                error={profileErrors.state?.message}
              />
              <Input
                label="Pincode"
                {...registerProfile('pincode')}
                error={profileErrors.pincode?.message}
              />
            </div>
            <div className={styles.actions}>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingProfile}
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isSavingProfile}>
                {submitLabel}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
