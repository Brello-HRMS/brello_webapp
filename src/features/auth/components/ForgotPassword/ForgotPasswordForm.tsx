import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/common/Button/Button';
import { useForgotPassword, useResetPasswordWithOtp } from '../../api/useLogin';
import { showToast } from '../../../ToastFeature/ShowToast';
import { EMAIL_REGEX, zodErrorsToFieldMap } from '../../../../utils/validation';
import styles from '../Login/Login.module.scss';

const forgotEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter your email address')
    .regex(EMAIL_REGEX, 'Enter a valid email address'),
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

export const ForgotPasswordForm: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'email') {
      const parsed = forgotEmailSchema.safeParse({ email });
      if (!parsed.success) {
        const mapped = zodErrorsToFieldMap(parsed.error);
        setFieldErrors(mapped);
        showToast(mapped.email || 'Please enter your email address', 'error');
        return;
      }
      setFieldErrors({});
      sendResetOtp({ email: parsed.data.email });
      return;
    }

    const parsed = forgotResetSchema.safeParse({ email, otp, newPassword });
    if (!parsed.success) {
      const mapped = zodErrorsToFieldMap(parsed.error);
      setFieldErrors(mapped);
      const firstMsg = parsed.error.issues[0]?.message || 'Please check your inputs';
      showToast(firstMsg, 'error');
      return;
    }
    setFieldErrors({});
    resetPassword({
      email: parsed.data.email,
      otp: parsed.data.otp,
      new_password: parsed.data.newPassword,
    });
  };

  return (
    <div className={styles.container}>
      <AuthFormWrapper
        title="Reset your password"
        subtitle={
          step === 'email'
            ? 'Enter your work email and we will send you a 6-digit OTP.'
            : `Enter the OTP sent to ${email} and choose a new password.`
        }
        onSubmit={handleSubmit}
      >
        <div className={styles.formBody}>
          <Input
            label="Work Email"
            type="email"
            placeholder="example@company.com"
            value={email}
            disabled={step === 'reset'}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
            }}
            error={fieldErrors.email}
          />

          {step === 'reset' && (
            <>
              <Input
                label="6-Digit OTP"
                type="text"
                placeholder="123456"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ''));
                  if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: '' }));
                }}
                error={fieldErrors.otp}
              />
              <Input
                label="New Password"
                type="password"
                placeholder="At least 8 chars (A-Z, a-z, 0-9, symbol)"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword)
                    setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                }}
                error={fieldErrors.newPassword}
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
