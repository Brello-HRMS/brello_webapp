import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';

import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/ui/Button/Button';
import { useLogin, useLoginWithOTP } from '../../api/useLogin';
import { showToast } from '../../../ToastFeature/ShowToast';
import { persistAuthResponse } from '../../../../utils/cookieUtils';

import styles from './Login.module.scss';

const otpLoginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email address'),
});

const passwordLoginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = {
  email: string;
  password?: string;
};

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<'otp' | 'password'>('otp');
  const authModeRef = useRef<'otp' | 'password'>('otp');

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    getValues,
    clearErrors,
    trigger,
  } = useForm<LoginFormValues>({
    resolver: (values, context, options) => {
      const schema = authModeRef.current === 'password' ? passwordLoginSchema : otpLoginSchema;
      return zodResolver(schema)(values, context, options);
    },
    mode: 'onChange',
  });

  const {
    mutate: loginWithOTP,
    isPending: isLoginWithOTPPending,
    error: loginWithOTPError,
  } = useLoginWithOTP({
    onSuccess: () => {
      const email = getValues('email');
      navigate('/auth/otp', { state: { email, resource: 'login' } });
      showToast('OTP sent successfully', 'success');
    },
    onError: (err) => showToast(err.message || 'Login failed. Please try again.', 'error'),
  });

  const {
    mutate: loginWithPassword,
    isPending: isPasswordPending,
    error: passwordLoginError,
  } = useLogin({
    onSuccess: (data) => {
      const { user, setup_required } = data.data;
      if (user.is_platform_admin) {
        showToast('Platform admins should log in via the Platform Admin app.', 'error');
        return;
      }
      persistAuthResponse(data);
      showToast('Signed in successfully', 'success');
      if (setup_required) {
        navigate('/auth/lead', { state: { userId: user.id } });
      } else {
        navigate('/dashboard');
      }
    },
    onError: (err) => showToast(err.message || 'Invalid email or password.', 'error'),
  });

  const onSubmit = (data: LoginFormValues) => {
    if (authMode === 'password') {
      loginWithPassword({
        email: data.email,
        password: data.password ?? '',
        device_fingerprint: 'web_panel',
      });
      return;
    }
    loginWithOTP({
      email: data.email,
    });
  };

  const activeError = authMode === 'password' ? passwordLoginError : loginWithOTPError;
  const isSubmitting = authMode === 'password' ? isPasswordPending : isLoginWithOTPPending;

  return (
    <div className={styles.container}>
      <AuthFormWrapper
        title="Manage employees easily starting from now"
        subtitle="Get started for free today!"
        onSubmit={handleSubmit(onSubmit)}
      >
        <div className={styles.formBody}>
          <Input
            label="Email Id"
            type="email"
            placeholder="example@company.com"
            error={errors.email?.message}
            {...register('email')}
          />

          {authMode === 'password' && (
            <>
              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                error={errors.password?.message}
                {...register('password')}
              />
              <div className={styles.helperRow}>
                <button
                  type="button"
                  className={styles.linkBtn}
                  onClick={() => navigate('/auth/forgot-password')}
                >
                  Forgot password?
                </button>
              </div>
            </>
          )}

          {activeError && (
            <p className={styles.errorMessage}>
              {activeError.message || 'Login failed. Please try again.'}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className={styles.submitBtn}
            disabled={isSubmitting || !isValid}
          >
            {authMode === 'password'
              ? isSubmitting
                ? 'Signing in...'
                : 'Sign In'
              : isSubmitting
                ? 'Sending...'
                : 'Send OTP'}
          </Button>

          <div className={styles.modeSwitch}>
            <button
              type="button"
              className={styles.linkBtn}
              onClick={() => {
                clearErrors();
                setAuthMode((prev) => {
                  const next = prev === 'otp' ? 'password' : 'otp';
                  authModeRef.current = next;
                  return next;
                });
                void trigger();
              }}
            >
              {authMode === 'otp' ? 'Sign in with Password instead' : 'Sign in with OTP instead'}
            </button>
          </div>
        </div>
      </AuthFormWrapper>
    </div>
  );
};
