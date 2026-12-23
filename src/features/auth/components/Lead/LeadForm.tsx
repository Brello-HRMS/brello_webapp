import React, { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Layers } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

import { useSetupCompany } from '../../api/useSetupCompany';
import { useIndustryTypes } from '../../api/useIndustryTypes';
import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import elementsStyles from '../AuthFormWrapper/AuthFormElements.module.scss';
import { Button } from '../../../../components/ui/Button/Button';
import { Input } from '../../../../components/ui/Input/Input';
import { Select } from '../../../../components/common/Select/Select';
import { persistAuthResponse } from '../../../../utils/cookieUtils';
import { getAuthUser } from '../../../../utils/authUtils';
import { validateFileUpload } from '../../../../utils/validation';
import { showToast } from '../../../ToastFeature/ShowToast';
import { uploadDocumentData, uploadDocumentUrl } from '../../../../api/documents';
import { getOrgProfile, updateOrgProfile } from '../../../organization/api';
import { subdomainFromCompanyName } from '../../utils/subdomain';

import styles from './LeadForm.module.scss';

import type { LoginResponse } from '../../api/authType';

type LeadFormData = {
  logo?: FileList;
  /** Optional: can be set later on the organisation profile */
  industry: string;
  companyName: string;
  workspaceURL: string;
};

// Workspace subdomains are used to build the tenant URL, so they must be a valid
// DNS label: lowercase letters/numbers, single hyphens between segments, no
// leading/trailing hyphen.
const WORKSPACE_URL_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Uploads the logo picked during setup and sets it on the new organisation's profile.
 * Runs after setup succeeds (the organisation and its profile only exist then).
 */
const uploadCompanyLogo = async (file: File, organizationId: string) => {
  const uploadRes = await uploadDocumentUrl({
    folderType: 'ORGANIZATION_LOGO',
    originalName: file.name,
    mimeType: file.type,
    size: file.size,
    organizationId,
  });
  const docId = uploadRes.data.documentId;
  await uploadDocumentData(docId, file);
  const profile = await getOrgProfile(organizationId);
  await updateOrgProfile(profile.data.id, { logo_id: docId });
};

export const LeadForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userId = (location.state?.userId as string | undefined) || getAuthUser()?.id;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<LeadFormData>({ defaultValues: { companyName: '', workspaceURL: '', industry: '' } });
  const logoRegister = register('logo');
  const logoFileRef = useRef<File | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  // The workspace address follows the company name until the person edits it.
  const [editingSubdomain, setEditingSubdomain] = useState(false);
  const subdomainTouched = useRef(false);
  const companyName = useWatch({ control, name: 'companyName' });
  const workspaceURL = useWatch({ control, name: 'workspaceURL' });
  useEffect(() => {
    if (subdomainTouched.current) return;
    setValue('workspaceURL', subdomainFromCompanyName(companyName ?? ''), {
      shouldValidate: !!errors.workspaceURL,
    });
  }, [companyName, setValue, errors.workspaceURL]);

  const {
    mutate: setupCompany,
    isPending,
    error: apiError,
  } = useSetupCompany({
    onSuccess: async (data: LoginResponse) => {
      persistAuthResponse(data);

      const logo = logoFileRef.current;
      const organizationId = data.data?.user?.organization_id ?? getAuthUser()?.organization_id;
      if (logo && organizationId) {
        setIsUploadingLogo(true);
        try {
          await uploadCompanyLogo(logo, organizationId);
        } catch {
          showToast(
            "Your workspace is ready, but the logo didn't upload. Add it later from your organisation profile.",
            'warning',
          );
        } finally {
          setIsUploadingLogo(false);
        }
      }

      navigate('/auth/welcome');
    },
  });

  // A taken or invalid subdomain comes back from the API: open the field so it can be fixed.
  useEffect(() => {
    if (apiError && /subdomain/i.test((apiError as Error).message ?? '')) {
      setEditingSubdomain(true);
    }
  }, [apiError]);

  const { data: industryTypesResp, isLoading: isIndustryTypesLoading } = useIndustryTypes();
  const industryTypes = industryTypesResp?.data || [];

  // Preview the selected logo. Object URLs are revoked on change/unmount to avoid leaks.
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileError = validateFileUpload(file, {
        maxSizeBytes: 5 * 1024 * 1024,
        allowedMimePrefixes: ['image/'],
        label: 'Company logo',
      });
      if (fileError) {
        showToast(fileError, 'error');
        e.target.value = '';
        return;
      }
    }
    logoRegister.onChange(e); // keep react-hook-form in sync
    logoFileRef.current = file ?? null;
    setLogoPreview(file ? URL.createObjectURL(file) : null);
  };
  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const onSubmit = (data: LeadFormData) => {
    if (!userId) return;
    setupCompany({
      name: data.companyName.trim(),
      subdomain: data.workspaceURL.trim(),
      business_type_id: data.industry || undefined,
      user_id: userId,
    });
  };

  if (!userId) {
    return (
      <AuthFormWrapper
        title="Your session has ended"
        subtitle="Log in again to finish setting up your workspace."
        onSubmit={(e) => {
          e.preventDefault();
          navigate('/auth/login');
        }}
      >
        <Button type="submit" variant="primary">
          Log in
        </Button>
      </AuthFormWrapper>
    );
  }

  return (
    <div>
      <AuthFormWrapper
        title="Set up your workspace"
        subtitle="Just a few details about your company."
        onSubmit={handleSubmit(onSubmit)}
      >
        <div className={styles.uploadSection}>
          {/* The box itself is the label so clicking anywhere in it opens the file picker. */}
          <label htmlFor="logo-upload" className={styles.uploadBox}>
            {logoPreview ? (
              <img src={logoPreview} alt="Company logo preview" className={styles.uploadPreview} />
            ) : (
              <Layers className={styles.uploadIconPlaceholder} />
            )}
            <input
              type="file"
              accept="image/*"
              className={styles.hiddenInput}
              id="logo-upload"
              {...logoRegister}
              onChange={handleLogoChange}
            />
          </label>
          <label htmlFor="logo-upload" className={styles.uploadLabel}>
            {logoPreview ? 'Change logo' : 'Add your logo (optional)'}
          </label>
        </div>

        <Input
          label="Company name *"
          id="companyName"
          type="text"
          placeholder="Company name"
          {...register('companyName', {
            validate: (v) =>
              v.trim().length >= 2 || 'Enter your company name (at least 2 characters)',
          })}
          error={errors.companyName?.message}
        />

        {/* Kept registered even while hidden so it's validated and submitted. */}
        <div className={editingSubdomain ? undefined : styles.hiddenField}>
          <Input
            label="Workspace address *"
            id="workspaceURL"
            type="text"
            placeholder="acme-inc"
            {...register('workspaceURL', {
              required: 'Choose a workspace address',
              onChange: () => {
                subdomainTouched.current = true;
              },
              pattern: {
                value: WORKSPACE_URL_REGEX,
                message: 'Use lowercase letters, numbers and hyphens only (e.g. acme-inc)',
              },
              minLength: { value: 2, message: 'Use at least 2 characters' },
            })}
            error={errors.workspaceURL?.message}
          />
        </div>
        {!editingSubdomain && (
          <p className={styles.subdomainSummary}>
            Workspace address: <strong>{workspaceURL || 'based on your company name'}</strong>{' '}
            <button
              type="button"
              className={styles.inlineLink}
              onClick={() => setEditingSubdomain(true)}
            >
              Change
            </button>
            {errors.workspaceURL?.message && (
              <span className={elementsStyles.error}> {errors.workspaceURL.message}</span>
            )}
          </p>
        )}

        <Controller
          name="industry"
          control={control}
          render={({ field }) => (
            <Select
              label="Industry (optional)"
              placeholder={isIndustryTypesLoading ? 'Loading industries...' : 'Select an industry'}
              options={industryTypes.map((industry) => ({
                value: industry.id,
                label: industry.name,
              }))}
              disabled={isIndustryTypesLoading}
              value={field.value}
              onChange={(value) => field.onChange(value)}
              error={errors.industry?.message}
            />
          )}
        />

        {apiError && (
          <span className={`${elementsStyles.error} ${elementsStyles.errorBlock}`}>
            {(apiError as Error)?.message || 'Company setup failed.'}
          </span>
        )}

        <Button type="submit" variant="primary" disabled={isPending || isUploadingLogo}>
          {isPending || isUploadingLogo ? 'Setting up your workspace…' : 'Create workspace'}
        </Button>
      </AuthFormWrapper>
    </div>
  );
};
