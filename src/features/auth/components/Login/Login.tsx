import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';

import { AnimatedIcon } from '../../../../components/common/AnimatedIcon/AnimatedIcon';
import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/ui/Button/Button';
import { useLoginWithOTP } from '../../api/useLogin';
import { showToast } from '../../../ToastFeature/ShowToast';

import styles from './Login.module.scss';

const otpLoginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your work email').email('Enter a valid email address'),
});

type LoginFormValues = z.infer<typeof otpLoginSchema>;

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefilledEmail = (location.state as { email?: string } | null)?.email ?? '';

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    getValues,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(otpLoginSchema),
    mode: 'onChange',
    defaultValues: { email: prefilledEmail },
  });

  const {
    mutate: loginWithOTP,
    isPending: isLoginWithOTPPending,
    error: loginWithOTPError,
  } = useLoginWithOTP({
    onSuccess: () => {
      const email = getValues('email');
      navigate('/auth/otp', { state: { email, resource: 'login' } });
      showToast('Code sent. Check your email.', 'success');
    },
  });

  const onSubmit = (data: LoginFormValues) => {
    loginWithOTP({
      email: data.email,
    });
  };

  return (
    <div className={styles.container}>
      <AnimatedIcon motion="pop" badge className={styles.heroIcon}>
        <Mail size={20} />
      </AnimatedIcon>
      <AuthFormWrapper
        title="Welcome back"
        subtitle="Enter your work email and we'll send you a sign-in code. No password needed."
        onSubmit={handleSubmit(onSubmit)}
      >
        <div className={styles.formBody}>
          <Input
            label="Work email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="example@company.com"
            error={errors.email?.message}
            {...register('email')}
          />

          {loginWithOTPError && (
            <p className={styles.errorMessage}>
              {loginWithOTPError.message || "We couldn't send a code. Try again."}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className={styles.submitBtn}
            disabled={isLoginWithOTPPending || !isValid}
          >
            {isLoginWithOTPPending ? 'Sending code…' : 'Send code'}
          </Button>

          <p className={styles.altAction}>
            New to Brello? <Link to="/auth/register">Create an account</Link>
          </p>
        </div>
      </AuthFormWrapper>
    </div>
  );
};
