import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/common/Button/Button';
import { useForgotPassword, useResetPasswordWithOtp } from '../../api/useLogin';
import { showToast } from '../../../ToastFeature/ShowToast';
import { EMAIL_REGEX } from '../../../../utils/validation';
import styles from '../Login/Login.module.scss';

const forgotEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter your email address')
    .regex(EMAIL_REGEX, 'Enter a valid email address'),
  otp: z.string().optional(),
  newPassword: z.string().optional(),
});

const forgotResetSchema = z.object({
  email: z.string().trim().regex(EMAIL_REGEX, 'Enter a valid email address'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter the 6-digit OTP'),
  newPassword: z
    .string()
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/,
      'Password must be at least 8 characters and include uppercase, lowercase, number, and special character',
    ),
});

type ForgotPasswordFormValues = {
  email: string;
  otp: string;
  newPassword: string;
};

export const ForgotPasswordForm: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(step === 'email' ? forgotEmailSchema : forgotResetSchema) as never,
    defaultValues: { email: '', otp: '', newPassword: '' },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const emailValue = watch('email');

  const { mutate: sendResetOtp, isPending: isSendingOtp } = useForgotPassword({
    onSuccess: () => {
      showToast('Password reset OTP sent to your email', 'success');
      setStep('reset');
    },
    onError: (err) => showToast(err.message || 'Unable to send reset OTP', 'error'),
  });

  const { mutate: resetPassword, isPending: isResetting } = useResetPasswordWithOtp({
    onSuccess: () => {
      showToast('Password updated! Please sign in with your new password.', 'success');
      navigate('/auth/login');
    },
    onError: (err) => showToast(err.message || 'Failed to reset password', 'error'),
  });

  const onSubmit = (data: ForgotPasswordFormValues) => {
    if (step === 'email') {
      sendResetOtp({ email: data.email.trim() });
      return;
    }
    resetPassword({
      email: data.email.trim(),
      otp: data.otp.trim(),
      new_password: data.newPassword,
    });
  };

  const onInvalid = (formErrors: FieldErrors<ForgotPasswordFormValues>) => {
    const firstMsg =
      formErrors.email?.message ||
      formErrors.otp?.message ||
      formErrors.newPassword?.message ||
      'Please check your inputs';
    showToast(firstMsg, 'error');
  };

  return (
    <div className={styles.container}>
      <AuthFormWrapper
        title="Reset your password"
        subtitle={
          step === 'email'
            ? 'Enter your work email and we will send you a 6-digit OTP.'
            : `Enter the OTP sent to ${emailValue} and choose a new password.`
        }
        onSubmit={handleSubmit(onSubmit, onInvalid)}
      >
        <div className={styles.formBody}>
          <Input
            label="Work Email"
            type="email"
            placeholder="example@company.com"
            disabled={step === 'reset'}
            {...register('email')}
            error={errors.email?.message}
          />

          {step === 'reset' && (
            <>
              <Input
                label="6-Digit OTP"
                type="text"
                placeholder="123456"
                maxLength={6}
                {...register('otp', {
                  onChange: (e) => {
                    e.target.value = e.target.value.replace(/\D/g, '');
                  },
                })}
                error={errors.otp?.message}
              />
              <Input
                label="New Password"
                type="password"
                placeholder="At least 8 chars (A-Z, a-z, 0-9, symbol)"
                {...register('newPassword')}
                error={errors.newPassword?.message}
              />
            </>
          )}

          <Button
            type="submit"
            variant="primary"
            className={styles.submitBtn}
            disabled={isSendingOtp || isResetting}
          >
            {step === 'email'
              ? isSendingOtp
                ? 'Sending OTP...'
                : 'Send Reset OTP'
              : isResetting
                ? 'Resetting...'
                : 'Reset Password'}
          </Button>

          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary, #64748b)',
              cursor: 'pointer',
              padding: 0,
              fontSize: '0.85rem',
            }}
          >
            Back to Sign In
          </button>
        </div>
      </AuthFormWrapper>
    </div>
  );
};
