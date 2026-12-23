import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

import { useVerifyOtp } from '../../api/useVerifyOtp';
import { AuthFormWrapper } from '../AuthFormWrapper/AuthFormWrapper';
import { Button } from '../../../../components/ui/Button/Button';
import elementsStyles from '../AuthFormWrapper/AuthFormElements.module.scss';
import { useLoginWithOTP, useVerifyLoginOtp } from '../../api/useLogin';
import { useResendOtp } from '../../api/useResendOtp';
import { showToast } from '../../../ToastFeature/ShowToast';
import { persistAuthResponse } from '../../../../utils/cookieUtils';

import styles from './OtpForm.module.scss';

import type { LoginResponse } from '../../api/authType';

export const OtpForm: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email as string | undefined;
  const resource = location.state?.resource as string | undefined;
  /** Set when sign-up verification just finished and a login code was sent automatically. */
  const justVerified = Boolean(location.state?.verified);
  const isLogin = resource === 'login';

  const { mutate: verifyOtp, isPending, error: apiError } = useVerifyOtp();

  const {
    mutate: verifyLoginOtp,
    isPending: isLoginPending,
    error: loginError,
  } = useVerifyLoginOtp();

  const { mutate: resendOtp, isPending: isResending, error: resendError } = useResendOtp();

  // After sign-up verification we send the login code ourselves so people don't have
  // to type their email a second time.
  const { mutate: sendLoginCode, isPending: isSendingLoginCode } = useLoginWithOTP();

  const [otp, setOtp] = useState<string[]>(Array(6).fill(''));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [timeLeft, setTimeLeft] = useState(29);

  useEffect(() => {
    if (!email) {
      navigate(resource === 'login' ? '/auth/login' : '/auth/register', { replace: true });
    }
  }, [email, resource, navigate]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timerId = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [timeLeft]);

  const handleResend = () => {
    if (!email) return;

    const purpose = resource === 'login' ? 'LOGIN' : 'LEAD_VERIFICATION';

    resendOtp(
      { email, purpose },
      {
        onSuccess: () => {
          setTimeLeft(29);
          showToast('New code sent', 'success');
        },
      },
    );
  };

  const handleChange = (element: HTMLInputElement, index: number) => {
    if (!/^\d?$/.test(element.value)) return false;

    setOtp([...otp.map((d, idx) => (idx === index ? element.value : d))]);

    // Focus next input
    if (element.value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      // When pressing backspace on an empty field, focus the previous one
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text/plain').trim().slice(0, 6);
    if (!/^\d+$/.test(pastedText)) return;
    const pastedData = pastedText.split('');

    const newOtp = [...otp];
    pastedData.forEach((char, index) => {
      if (index < 6) newOtp[index] = char;
    });
    setOtp(newOtp);

    // Focus the next empty input or the last one
    const nextEmptyIndex = newOtp.findIndex((val) => val === '');
    const focusIndex = nextEmptyIndex === -1 ? 5 : nextEmptyIndex;
    inputRefs.current[focusIndex]?.focus();
  };

  const submitOtp = (otpCode: string) => {
    if (!email || isPending || isLoginPending) return;
    if (resource === 'login') {
      verifyLoginOtp(
        { email, otp: otpCode, device_fingerprint: 'admin_panel' },
        {
          onSuccess: (data: LoginResponse) => {
            const { user, setup_required } = data.data;

            if (user.is_platform_admin) {
              showToast('Platform admins should log in via the Platform Admin app.', 'error');
              return;
            }

            persistAuthResponse(data);
            if (setup_required) {
              navigate('/auth/lead', { state: { userId: user.id } });
            } else {
              navigate('/dashboard');
            }
          },
        },
      );
    } else {
      verifyOtp(
        { email, otp: otpCode },
        {
          onSuccess: () => {
            sendLoginCode(
              { email },
              {
                onSuccess: () => {
                  setOtp(Array(6).fill(''));
                  setTimeLeft(29);
                  inputRefs.current[0]?.focus();
                  navigate('/auth/otp', {
                    replace: true,
                    state: { email, resource: 'login', verified: true },
                  });
                },
                onError: () => {
                  showToast('Email verified. Log in to continue.', 'success');
                  navigate('/auth/login', { state: { email } });
                },
              },
            );
          },
        },
      );
    }
  };

  useEffect(() => {
    if (isPending || isLoginPending) return;
    const otpCode = otp.join('');
    if (/^\d{6}$/.test(otpCode)) {
      submitOtp(otpCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const otpCode = otp.join('');
    if (otpCode.length === 6 && !otp.includes('')) {
      submitOtp(otpCode);
    }
  };

  return (
    <div>
      <AuthFormWrapper
        title={justVerified ? 'Email verified' : isLogin ? 'Check your email' : 'Verify your email'}
        subtitle={
          justVerified
            ? `One last step: enter the login code we just sent to ${email || 'your email'}.`
            : `Enter the 6-digit code we sent to ${email || 'your email'}.`
        }
        onSubmit={handleSubmit}
      >
        <div className={styles.otpSection}>
          <label className={elementsStyles.label}>
            6-digit code<span className={elementsStyles.required}>*</span>
          </label>

          <div className={styles.otpInputContainer} onPaste={handlePaste}>
            {otp.map((data, index) => {
              return (
                <React.Fragment key={index}>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    aria-label={`Digit ${index + 1}`}
                    autoFocus={index === 0}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    value={data}
                    onChange={(e) => handleChange(e.target, index)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    className={styles.otpInput}
                    // placeholder="0"
                  />
                  {index === 2 && <span className={styles.separator}>-</span>}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className={styles.actions}>
          {(apiError || resendError || loginError) && (
            <span className={`${elementsStyles.error} ${elementsStyles.errorBlock}`}>
              {(apiError as Error)?.message ||
                (loginError as Error)?.message ||
                (resendError as Error)?.message ||
                "That code didn't work. Try again."}
            </span>
          )}
          <Button
            type="submit"
            variant="primary"
            disabled={
              otp.join('').length !== 6 || isPending || isLoginPending || isSendingLoginCode
            }
          >
            {isPending || isLoginPending || isSendingLoginCode ? 'Verifying…' : 'Continue'}
          </Button>
        </div>

        <div className={styles.resendAction}>
          {timeLeft > 0 ? (
            <p className={styles.timerText}>
              Resend code in 00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}s
            </p>
          ) : (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className={styles.resendButton}
            >
              {isResending ? 'Sending…' : 'Resend code'}
            </button>
          )}
          <p className={styles.timerText}>
            Wrong email?{' '}
            <button
              type="button"
              className={styles.resendButton}
              onClick={() =>
                navigate(isLogin ? '/auth/login' : '/auth/register', { state: { email } })
              }
            >
              Change it
            </button>
          </p>
        </div>
      </AuthFormWrapper>
    </div>
  );
};
