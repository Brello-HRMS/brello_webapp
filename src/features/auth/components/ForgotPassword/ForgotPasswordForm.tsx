import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/common/Button/Button';
import { useForgotPassword, useResetPasswordWithOtp } from '../../api/useLogin';
import { showToast } from '../../../ToastFeature/ShowToast';
import styles from '../Login/Login.module.scss';

export const ForgotPasswordForm: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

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
      if (!email.trim()) {
        showToast('Please enter your email address', 'error');
        return;
      }
      sendResetOtp({ email: email.trim() });
      return;
    }

    if (otp.trim().length !== 6) {
      showToast('Please enter the 6-digit OTP', 'error');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(newPassword)) {
      showToast(
        'Password must be at least 8 characters and include uppercase, lowercase, number, and special character (@$!%*?&)',
        'error',
      );
      return;
    }
    resetPassword({ email: email.trim(), otp: otp.trim(), new_password: newPassword });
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
            onChange={(e) => setEmail(e.target.value)}
          />

          {step === 'reset' && (
            <>
              <Input
                label="6-Digit OTP"
                type="text"
                placeholder="123456"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              <Input
                label="New Password"
                type="password"
                placeholder="At least 8 chars (A-Z, a-z, 0-9, symbol)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
