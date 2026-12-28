import React, { type ReactNode } from 'react';
import { ArrowLeft, CalendarCheck, Clock, Wallet } from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { Logo } from '../../../../components/common/Logo/Logo';
import { AnimatedIcon } from '../../../../components/common/AnimatedIcon/AnimatedIcon';
import { AuthArtwork } from '../AuthArtwork/AuthArtwork';
import { AuthSteps } from '../AuthSteps/AuthSteps';

import styles from './AuthLayout.module.scss';

interface AuthLayoutProps {
  children?: ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const showBackButton = /^\/auth\/(otp|lead)\/?$/i.test(location.pathname);
  const showLogoContent = /^\/auth\/(login|otp)\/?$/i.test(location.pathname);

  // Sign-up has three steps; signing in has none.
  const isSignupOtp =
    /^\/auth\/otp\/?$/i.test(location.pathname) &&
    (location.state as { resource?: string } | null)?.resource === 'register';
  const signupStep = /^\/auth\/register\/?$/i.test(location.pathname)
    ? 1
    : isSignupOtp
      ? 2
      : /^\/auth\/lead\/?$/i.test(location.pathname)
        ? 3
        : null;

  return (
    <div className={styles.container}>
      {/* Left side: what you get */}
      <aside className={styles.leftPanel}>
        <div className={styles.brand}>
          <Logo />
        </div>
        <div className={styles.artWrap}>
          <AuthArtwork />
        </div>
        <div className={styles.pitch}>
          <h2 className={styles.pitchTitle}>HR, attendance and payroll in one place.</h2>
          <p className={styles.pitchText}>Start free for 30 days. No credit card needed.</p>
          <ul className={styles.benefits}>
            <li>
              <AnimatedIcon motion="float">
                <Clock size={18} />
              </AnimatedIcon>
              <span>Ready in about 2 minutes</span>
            </li>
            <li>
              <AnimatedIcon motion="float" delay={0.4}>
                <CalendarCheck size={18} />
              </AnimatedIcon>
              <span>Attendance and leave work from day one</span>
            </li>
            <li>
              <AnimatedIcon motion="float" delay={0.8}>
                <Wallet size={18} />
              </AnimatedIcon>
              <span>Payroll when you are ready for it</span>
            </li>
          </ul>
        </div>
      </aside>

      {/* Right side form area */}
      <div className={styles.rightPanel}>
        <div className={styles.formContent}>
          {showBackButton && (
            <button className={styles.backButton} onClick={() => navigate(-1)}>
              <ArrowLeft size={16} className={styles.backIcon} />
              Back
            </button>
          )}
          {signupStep && <AuthSteps current={signupStep} />}
          {showLogoContent && (
            <div className={styles.logoWrapper}>
              <Logo />
            </div>
          )}
          {children || <Outlet />}
        </div>
      </div>
    </div>
  );
};
