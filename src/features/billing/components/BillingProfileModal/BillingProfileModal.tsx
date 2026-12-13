import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Modal } from '../../../../components/common/Modal/Modal';
import { Button } from '../../../../components/ui/Button/Button';
import { Input } from '../../../../components/ui/Input/Input';
import { EMAIL_REGEX, GSTIN_REGEX } from '../../../../utils/validation';
import { useBillingProfile, useUpsertBillingProfile } from '../../hooks';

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
}

/**
 * Modal for viewing and updating organization billing/GST profile details.
 */
export const BillingProfileModal: React.FC<BillingProfileModalProps> = ({ isOpen, onClose }) => {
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
      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600 }}>Billing Profile</h3>
        {isProfileLoading ? (
          <div style={{ padding: '1.5rem', textAlign: 'center' }}>Loading billing profile…</div>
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
                  onSuccess: onClose,
                },
              );
            })}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <Input
              label="Legal Business Name"
              {...registerProfile('legal_business_name')}
              error={profileErrors.legal_business_name?.message}
            />
            <Input
              label="GSTIN"
              {...registerProfile('gst_number')}
              error={profileErrors.gst_number?.message}
            />
            <Input
              label="Billing Email"
              type="email"
              {...registerProfile('billing_email')}
              error={profileErrors.billing_email?.message}
            />
            <Input
              label="Billing Address"
              {...registerProfile('billing_address')}
              error={profileErrors.billing_address?.message}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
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
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.5rem',
                marginTop: '0.5rem',
              }}
            >
              <Button
                type="button"
                variant="outline"
                disabled={isSavingProfile}
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={isSavingProfile}>
                Save Profile
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
