import React, { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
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
import { subdomainFromCompanyName } from '../../utils/subdomain';

import styles from './LeadForm.module.scss';

import type { LoginResponse } from '../../api/authType';

type LeadFormData = {
  /** Optional: can be set later on the organisation profile */
  industry: string;
  companyName: string;
  workspaceURL: string;
};

// Workspace subdomains are used to build the tenant URL, so they must be a valid
// DNS label: lowercase letters/numbers, single hyphens between segments, no
// leading/trailing hyphen.
const WORKSPACE_URL_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

  // The workspace address follows the company name until the person edits it.
  const [editingSubdomain, setEditingSubdomain] = useState(false);
  const [subdomainTouched, setSubdomainTouched] = useState(false);
  const companyName = useWatch({ control, name: 'companyName' });
  const workspaceURL = useWatch({ control, name: 'workspaceURL' });
  useEffect(() => {
    if (subdomainTouched) return;
    setValue('workspaceURL', subdomainFromCompanyName(companyName ?? ''), {
      shouldValidate: !!errors.workspaceURL,
    });
  }, [companyName, setValue, errors.workspaceURL, subdomainTouched]);

  const {
    mutate: setupCompany,
    isPending,
    error: apiError,
  } = useSetupCompany({
    onSuccess: (data: LoginResponse) => {
      persistAuthResponse(data);
      navigate('/auth/welcome');
    },
  });

  // A taken or invalid subdomain comes back from the API: show the field so it can be fixed.
  const subdomainRejected = !!apiError && /subdomain/i.test((apiError as Error).message ?? '');
  const showSubdomainField = editingSubdomain || subdomainRejected;

  const { data: industryTypesResp, isLoading: isIndustryTypesLoading } = useIndustryTypes();
  const industryTypes = industryTypesResp?.data || [];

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
        title="Name your workspace"
        subtitle="Last step. You can add your logo and the rest later."
        onSubmit={handleSubmit(onSubmit)}
      >
        <Input
          label="Company name"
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
        <div className={showSubdomainField ? undefined : styles.hiddenField}>
          <Input
            label="Workspace address *"
            id="workspaceURL"
            type="text"
            placeholder="acme-inc"
            {...register('workspaceURL', {
              required: 'Choose a workspace address',
              onChange: () => {
                setSubdomainTouched(true);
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
        {!showSubdomainField && (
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

        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Creating your workspace…' : 'Create workspace'}
        </Button>
      </AuthFormWrapper>
    </div>
  );
};
