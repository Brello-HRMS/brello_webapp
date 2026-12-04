import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { useRegister } from '../../api/useRegister';
import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import elementsStyles from '../AuthFormWrapper/AuthFormElements.module.scss';
import { Input } from '../../../../components/ui/Input/Input';
import { PhoneInput } from '../../../../components/ui/PhoneInput/PhoneInput';
import { Button } from '../../../../components/ui/Button/Button';
import { Select } from '../../../../components/common/Select/Select';
import { apiClient } from '../../../../lib/axios';
import { envVars } from '../../../../utils/envVars';

import styles from './RegisterForm.module.scss';

type PublicPlan = {
  id: string;
  name: string;
  price?: number | string;
  enterprise_id?: string | null;
  description?: string | null;
};

type RegisterFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  agreeToTerms: boolean;
};

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const queryParams = new URLSearchParams(routerLocation.search);
  const queryPlanId = queryParams.get('plan_id') || '';
  const [chosenPlanId, setChosenPlanId] = useState<string>('');
  const { mutate: registerLead, isPending, error: apiError } = useRegister();

  const { data: plansResponse, isLoading: isPlansLoading } = useQuery<
    PublicPlan[] | { data?: PublicPlan[] }
  >({
    queryKey: ['public-plans'],
    queryFn: () => apiClient.get(`${envVars.BRELLO_BASE_API}/plans`),
  });

  const plans: PublicPlan[] = useMemo(() => {
    if (Array.isArray(plansResponse)) return plansResponse;
    if (plansResponse && Array.isArray(plansResponse.data)) return plansResponse.data;
    return [];
  }, [plansResponse]);

  const activePlanId = chosenPlanId || queryPlanId || plans[0]?.id || '';

  const { data: singlePlanResponse } = useQuery<PublicPlan | { data?: PublicPlan }>({
    queryKey: ['plan', activePlanId],
    queryFn: () => apiClient.get(`${envVars.BRELLO_BASE_API}/plans/${activePlanId}`),
    enabled: !!activePlanId && !plans.some((p) => p.id === activePlanId),
  });

  const selectedPlan = useMemo(() => {
    const fromList = plans.find((p) => p.id === activePlanId);
    if (fromList) return fromList;
    if (!singlePlanResponse) return undefined;
    return 'data' in singlePlanResponse && singlePlanResponse.data
      ? singlePlanResponse.data
      : (singlePlanResponse as PublicPlan);
  }, [plans, activePlanId, singlePlanResponse]);

  const enterpriseId: string | undefined = selectedPlan?.enterprise_id ?? undefined;

  const planOptions = useMemo(
    () =>
      plans.map((p) => ({
        value: p.id,
        label:
          Number(p.price ?? 0) > 0 ? `${p.name} (₹${Number(p.price)}/emp/mo)` : `${p.name} (Free)`,
        description: p.description || undefined,
      })),
    [plans],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<RegisterFormData>();

  const onSubmit = (data: RegisterFormData) => {
    if (!activePlanId) return;

    registerLead(
      {
        email: data.email,
        first_name: data.firstName,
        last_name: data.lastName,
        phone: data.phone,
        password: data.password,
        plan_id: activePlanId,
        enterprise_id: enterpriseId,
        location: 'India',
        device: 'MacOS - Chrome',
        source: 'website',
      },
      {
        onSuccess: () => {
          navigate('/auth/otp', { state: { email: data.email } });
        },
      },
    );
  };

  return (
    <AuthFormWrapper
      title="Create your account."
      subtitle="Sign up to get started with Brello today!"
      onSubmit={handleSubmit(onSubmit)}
    >
      {planOptions.length > 0 && (
        <Select
          label="Plan"
          required
          placeholder={isPlansLoading ? 'Loading plans...' : 'Select a plan'}
          options={planOptions}
          value={activePlanId}
          onChange={(val) => setChosenPlanId(String(val))}
          disabled={isPlansLoading}
        />
      )}
      <div className={elementsStyles.row}>
        <Input
          label="First Name *"
          {...register('firstName', { required: 'First name is required' })}
          error={errors.firstName?.message}
        />
        <Input
          label="Last Name *"
          {...register('lastName', { required: 'Last name is required' })}
          error={errors.lastName?.message}
        />
      </div>

      <div className={elementsStyles.row}>
        <Input
          label="Work Email *"
          {...register('email', {
            required: 'Email is required',
            pattern: {
              value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
              message: 'Invalid email address',
            },
          })}
          type="email"
          error={errors.email?.message}
        />
        <PhoneInput
          label="Phone number *"
          {...register('phone', {
            required: 'Phone is required',
            pattern: {
              value: /^[0-9]{10}$/,
              message: 'Phone number must be exactly 10 digits',
            },
          })}
          error={errors.phone?.message}
        />
      </div>

      <Input
        label="Password *"
        {...register('password', {
          required: 'Password is required',
          minLength: { value: 8, message: 'Password must be at least 8 characters' },
          pattern: {
            value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
            message: 'Must include uppercase, lowercase, number, and special character (@$!%*?&)',
          },
        })}
        type="password"
        error={errors.password?.message}
      />

      <Input
        label="Confirm Password *"
        {...register('confirmPassword', {
          required: 'Please confirm password',
          validate: (value) => value === getValues('password') || 'Passwords do not match',
        })}
        type="password"
        error={errors.confirmPassword?.message}
      />

      <div className={elementsStyles.checkboxGroup}>
        <input
          type="checkbox"
          id="terms"
          {...register('agreeToTerms', { required: 'You must agree to the terms' })}
        />
        <label htmlFor="terms">
          I agree to the <strong>Terms & Conditions</strong> and <strong>Privacy Policy</strong>.
        </label>
      </div>
      {errors.agreeToTerms && (
        <span className={elementsStyles.error}>{errors.agreeToTerms.message}</span>
      )}

      {apiError && (
        <span className={elementsStyles.error} style={{ display: 'block', marginBottom: '16px' }}>
          {(apiError as Error)?.message || 'Registration failed. Please try again.'}
        </span>
      )}

      <Button type="submit" variant="primary" disabled={isPending || !activePlanId}>
        {isPending ? 'Registering...' : 'Continue'}
      </Button>

      <div className={styles.loginLink}>
        Already have an account? <span onClick={() => navigate('/auth/login')}>Log In</span>
      </div>
    </AuthFormWrapper>
  );
};
