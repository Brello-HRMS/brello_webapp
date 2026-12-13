/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Camera, Info } from 'lucide-react';

import { Input } from '../../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../../components/ui/DatePicker/DatePicker';
import { Button } from '../../../../../components/common';
import { showToast } from '../../../../ToastFeature/ShowToast';
import { resolveAssetUrl } from '../../../../../utils/assetUrl';
import {
  EMAIL_REGEX,
  getLocalTodayIso,
  PHONE_E164_OR_LOCAL_REGEX,
  validateFileUpload,
} from '../../../../../utils/validation';
import { uploadEmployeePhoto } from '../../../api/employee';
import { useWizard } from '../WizardContext';
import { useEmployeeWizard } from '../../../hooks/useEmployeeWizard';

import styles from './PersonalInfoStep.module.scss';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100, 'Too long'),
  lastName: z.string().trim().min(1, 'Last name is required').max(100, 'Too long'),
  email: z.string().trim().min(1, 'Email is required').regex(EMAIL_REGEX, 'Invalid email address'),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => !v || PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
      'Enter a valid phone number (7-15 digits)',
    )
    .optional(),
  dob: z
    .string()
    .refine((v) => !v || v <= getLocalTodayIso(), 'Date of birth cannot be in the future')
    .optional(),
  address: z.string().trim().max(300, 'Address must be at most 300 characters').optional(),
  emergencyContact: z
    .string()
    .trim()
    .refine(
      (v) => !v || PHONE_E164_OR_LOCAL_REGEX.test(v.replace(/[\s()-]/g, '')),
      'Enter a valid emergency contact number',
    )
    .optional(),
});

type FormData = z.infer<typeof schema>;

interface PersonalInfoStepProps {
  onClose: () => void;
}

export const PersonalInfoStep: React.FC<PersonalInfoStepProps> = ({ onClose }) => {
  const {
    employeeId,
    setEmployeeId,
    updateFormData,
    nextStep,
    formData,
    isEditMode,
    lockedFields,
  } = useWizard();
  const isLocked = (field: string) => lockedFields.includes(field);
  const { createDraftMutation, updatePersonalMutation } = useEmployeeWizard();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(
    resolveAssetUrl(formData.avatar),
  );
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false);

  // Sync preview with the latest avatar URL when formData is hydrated (edit mode)
  React.useEffect(() => {
    if (formData.avatar && !photoFile) {
      setPhotoPreview(resolveAssetUrl(formData.avatar));
    }
  }, [formData.avatar, photoFile]);

  const uploadPhotoIfNeeded = React.useCallback(
    async (targetEmployeeId: string) => {
      if (!photoFile) return;
      setIsUploadingPhoto(true);
      try {
        const res = await uploadEmployeePhoto(targetEmployeeId, photoFile);
        const newUrl = res?.data?.avatar ?? null;
        updateFormData({ avatar: newUrl });
        setPhotoFile(null);
      } catch (err: any) {
        showToast(err?.data?.message || 'Failed to upload photo', 'error');
      } finally {
        setIsUploadingPhoto(false);
      }
    },
    [photoFile, updateFormData],
  );

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: formData.firstName || '',
      lastName: formData.lastName || '',
      email: formData.email || '',
      phone: formData.phone || '',
      dob: formData.dob || '',
      address: formData.address || '',
      emergencyContact: formData.emergencyContact || '',
    },
  });

  // Auto-save to context on change via subscription
  React.useEffect(() => {
    const subscription = watch((value) => {
      updateFormData(value);
    });
    return () => subscription.unsubscribe();
  }, [watch, updateFormData]);

  const onSubmit = (data: FormData) => {
    updateFormData(data);

    if (isEditMode && employeeId) {
      updatePersonalMutation.mutate(
        {
          id: employeeId,
          data: {
            dob: data.dob || undefined,
            presentAddress: data.address || undefined,
          },
        },
        {
          onSuccess: async () => {
            await uploadPhotoIfNeeded(employeeId);
            nextStep();
          },
        },
      );
      return;
    }

    if (employeeId) {
      uploadPhotoIfNeeded(employeeId).then(() => nextStep());
      return;
    }

    createDraftMutation.mutate(
      {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
      },
      {
        onSuccess: async (response: any) => {
          const newId = response?.data?.id;
          if (newId) {
            setEmployeeId(newId);
            await uploadPhotoIfNeeded(newId);
          }
          nextStep();
        },
      },
    );
  };

  const handlePhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 5 * 1024 * 1024,
      allowedMimePrefixes: ['image/'],
      label: 'Photo',
    });
    if (fileError) {
      showToast(fileError, 'error');
      e.target.value = '';
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPhotoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDraft = () => {
    // Already saved via auto-sync, just close
    onClose();
  };

  const isPending =
    createDraftMutation.isPending || updatePersonalMutation.isPending || isUploadingPhoto;

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        style={{ display: 'none' }}
      />
      <div className={styles.photoUploadContainer} onClick={handlePhotoClick}>
        <div className={styles.photoPlaceholder}>
          {photoPreview ? (
            <img src={photoPreview} alt="Profile Preview" className={styles.previewImage} />
          ) : (
            <Camera size={24} className={styles.cameraIcon} />
          )}
        </div>
        <div className={styles.uploadTextContainer}>
          <p className={styles.uploadTitle}>Click to upload photo</p>
          <p className={styles.uploadSubtitle}>PNG, JPG upto 5MB</p>
        </div>
      </div>

      <div className={styles.row}>
        <Input
          label="First Name"
          required
          placeholder="First name"
          {...register('firstName')}
          error={errors.firstName?.message}
          disabled={isLocked('firstName')}
        />
        <Input
          label="Last Name"
          required
          placeholder="Last name"
          {...register('lastName')}
          error={errors.lastName?.message}
          disabled={isLocked('lastName')}
        />
      </div>

      <Input
        label="Official Email"
        required
        placeholder="example@company.com"
        {...register('email')}
        error={errors.email?.message}
        className={styles.fullWidth}
        disabled={isEditMode || isLocked('email')}
      />
      {isLocked('firstName') && (
        <p className={styles.infoAlert} style={{ marginTop: '-8px' }}>
          Enter the candidate's official company email — not the personal email they applied with.
        </p>
      )}

      <div className={styles.infoAlert}>
        <div className={styles.infoContent}>
          <Info size={16} className={styles.infoIcon} />
          <span>Only name & email required to save as draft</span>
        </div>
      </div>

      <div className={styles.row}>
        <Controller
          name="dob"
          control={control}
          render={({ field }) => (
            <DatePicker
              label="DOB (Optional)"
              value={field.value}
              onChange={field.onChange}
              error={errors.dob?.message}
            />
          )}
        />
        <Input
          label="Phone (Optional)"
          required={false}
          placeholder="+91"
          {...register('phone')}
          error={errors.phone?.message}
        />
      </div>

      <Input
        label="Address (Optional)"
        required={false}
        placeholder="Street Address, Apt/Suite. City, State, Zip Code"
        {...register('address')}
        error={errors.address?.message}
        className={styles.fullWidth}
      />

      <Input
        label="Emergency Contact (Optional)"
        required={false}
        placeholder="+91"
        {...register('emergencyContact')}
        error={errors.emergencyContact?.message}
        className={styles.fullWidth}
      />

      <div className={styles.actions}>
        <Button
          variant="secondary"
          type="button"
          onClick={isEditMode ? onClose : handleSaveDraft}
          className={styles.saveDraftButton}
          isLoading={isPending}
        >
          {isEditMode ? 'Cancel' : 'Save draft'}
        </Button>
        <Button variant="primary" type="submit" className={styles.nextButton} isLoading={isPending}>
          Next
        </Button>
      </div>
    </form>
  );
};
