import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { EMAIL_REGEX } from '../../../../utils/validation';

import styles from './RegisterForm.module.scss';

type PublicPlan = {
  id: string;
  name: string;
  price?: number | string;
  enterprise_id?: string | null;
  description?: string | null;
};

const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(100, 'Too long'),
    lastName: z.string().trim().min(1, 'Last name is required').max(100, 'Too long'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .regex(EMAIL_REGEX, 'Invalid email address'),
    phone: z
      .string()
      .trim()
      .min(1, 'Phone is required')
      .regex(/^[0-9]{10}$/, 'Phone number must be exactly 10 digits'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/,
        'Must include uppercase, lowercase, number, and special character',
      ),
    confirmPassword: z.string().min(1, 'Please confirm password'),
    agreeToTerms: z.boolean().refine((val) => val === true, 'You must agree to the terms'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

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
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      agreeToTerms: false,
    },
  });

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
        <Input label="First Name *" {...register('firstName')} error={errors.firstName?.message} />
        <Input label="Last Name *" {...register('lastName')} error={errors.lastName?.message} />
      </div>

      <div className={elementsStyles.row}>
        <Input
          label="Work Email *"
          {...register('email')}
          type="email"
          error={errors.email?.message}
        />
        <PhoneInput label="Phone number *" {...register('phone')} error={errors.phone?.message} />
      </div>

      <Input
        label="Password *"
        {...register('password')}
        type="password"
        error={errors.password?.message}
      />

      <Input
        label="Confirm Password *"
        {...register('confirmPassword')}
        type="password"
        error={errors.confirmPassword?.message}
      />

      <div className={elementsStyles.checkboxGroup}>
        <input type="checkbox" id="terms" {...register('agreeToTerms')} />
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
