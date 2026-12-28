import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { useRegister } from '../../api/useRegister';
import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import elementsStyles from '../AuthFormWrapper/AuthFormElements.module.scss';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/ui/Button/Button';
import { apiClient } from '../../../../lib/axios';
import { envVars } from '../../../../utils/envVars';
import { EMAIL_REGEX } from '../../../../utils/validation';
import { describeBrowser } from '../../../feedback/utils/describeBrowser';
import { PRIVACY_URL, TERMS_URL } from '../../constants/legalLinks';

import styles from './RegisterForm.module.scss';

type PublicPlan = {
  id: string;
  name: string;
  price?: number | string;
  enterprise_id?: string | null;
  description?: string | null;
};

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Enter your name')
    .min(2, 'Use at least 2 characters')
    .max(200, 'Too long'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter your work email')
    .regex(EMAIL_REGEX, 'Enter a valid email address'),
  agreeToTerms: z.boolean().refine((val) => val === true, 'Agree to the terms to continue'),
});

type RegisterFormData = z.infer<typeof registerSchema>;

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const queryParams = new URLSearchParams(routerLocation.search);
  const queryPlanId = queryParams.get('plan_id') || '';
  const { mutate: registerLead, isPending, error: apiError } = useRegister();

  const { data: plansResponse } = useQuery<PublicPlan[] | { data?: PublicPlan[] }>({
    queryKey: ['public-plans'],
    queryFn: () => apiClient.get(`${envVars.BRELLO_BASE_API}/plans`),
    enabled: !queryPlanId,
  });

  const plans: PublicPlan[] = useMemo(() => {
    if (Array.isArray(plansResponse)) return plansResponse;
    if (plansResponse && Array.isArray(plansResponse.data)) return plansResponse.data;
    return [];
  }, [plansResponse]);

  const activePlanId = queryPlanId || plans[0]?.id || '';

  const { data: singlePlanResponse } = useQuery<PublicPlan | { data?: PublicPlan }>({
    queryKey: ['plan', queryPlanId],
    queryFn: () => apiClient.get(`${envVars.BRELLO_BASE_API}/plans/${queryPlanId}`),
    enabled: !!queryPlanId,
  });

  const selectedPlan = useMemo(() => {
    if (queryPlanId && singlePlanResponse) {
      const raw = singlePlanResponse as {
        data?: PublicPlan | { data?: PublicPlan };
      };
      if (raw.data) {
        return 'data' in raw.data && raw.data.data ? raw.data.data : (raw.data as PublicPlan);
      }
      return singlePlanResponse as PublicPlan;
    }
    return plans.find((p) => p.id === activePlanId);
  }, [plans, activePlanId, queryPlanId, singlePlanResponse]);

  const enterpriseId: string | undefined = selectedPlan?.enterprise_id ?? undefined;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: (routerLocation.state as { email?: string } | null)?.email ?? '',
      agreeToTerms: false,
    },
  });

  const onSubmit = (data: RegisterFormData) => {
    if (!activePlanId) return;

    // One name field: the first word is the first name, the rest is the last name.
    const [firstName, ...rest] = data.fullName.trim().split(/\s+/);
    registerLead(
      {
        email: data.email,
        first_name: firstName,
        last_name: rest.join(' ') || undefined,
        plan_id: activePlanId,
        enterprise_id: enterpriseId,
        location: Intl.DateTimeFormat().resolvedOptions().timeZone,
        device: describeBrowser(),
        source: 'website',
      },
      {
        onSuccess: () => {
          navigate('/auth/otp', { state: { email: data.email, resource: 'register' } });
        },
      },
    );
  };

  return (
    <AuthFormWrapper
      title="Create your account"
      subtitle="Free for 30 days. We'll email you a code to confirm it's you."
      onSubmit={handleSubmit(onSubmit)}
    >
      <Input
        label="Your name"
        autoComplete="name"
        autoFocus
        {...register('fullName')}
        error={errors.fullName?.message}
      />

      <Input
        label="Work email"
        autoComplete="email"
        {...register('email')}
        type="email"
        error={errors.email?.message}
      />

      <div className={elementsStyles.checkboxGroup}>
        <input type="checkbox" id="terms" {...register('agreeToTerms')} />
        <label htmlFor="terms">
          I agree to the{' '}
          <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">
            Terms of service
          </a>{' '}
          and{' '}
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
            Privacy policy
          </a>
          .
        </label>
      </div>
      {errors.agreeToTerms && (
        <span className={elementsStyles.error}>{errors.agreeToTerms.message}</span>
      )}

      {apiError && (
        <span className={`${elementsStyles.error} ${elementsStyles.errorBlock}`}>
          {(apiError as Error)?.message || 'Registration failed. Please try again.'}
        </span>
      )}

      <Button type="submit" variant="primary" disabled={isPending || !activePlanId}>
        {isPending ? 'Creating account…' : 'Create account'}
      </Button>

      <div className={styles.loginLink}>
        Already have an account? <Link to="/auth/login">Log in</Link>
      </div>
    </AuthFormWrapper>
  );
};
