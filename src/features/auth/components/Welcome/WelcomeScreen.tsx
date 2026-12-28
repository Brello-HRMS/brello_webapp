import React from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Building2, BadgeCheck, Sparkles, PartyPopper, ChevronRight } from 'lucide-react';

import { AnimatedIcon } from '../../../../components/common/AnimatedIcon/AnimatedIcon';
import { Button } from '../../../../components/ui/Button/Button';
import { SETUP_STEPS } from '../../../dashboard/config/setupSteps';

import styles from './WelcomeScreen.module.scss';

// The first steps of the dashboard Setup guide, in the same order, as deep links.
const STEP_ICONS = [Building2, BadgeCheck, UserPlus];
const STEPS = SETUP_STEPS.slice(0, STEP_ICONS.length).map((step, i) => ({
  ...step,
  icon: STEP_ICONS[i],
}));

export const WelcomeScreen: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.iconWrapper}>
          <AnimatedIcon motion="pop">
            <PartyPopper className={styles.confettiIcon} strokeWidth={2} aria-hidden="true" />
          </AnimatedIcon>
        </div>

        <h1 className={styles.title}>Welcome to Brello!</h1>

        <div className={styles.badge}>
          <Sparkles size={14} />
          30 days free — every feature unlocked
        </div>

        <p className={styles.subtitle}>
          Your workspace is live and your full trial has just begun. Take your time — set things up
          at your own pace, and we&apos;ll be right beside you every step of the way.
        </p>

        <div className={styles.card}>
          <h3 className={styles.cardTitle}>Here&apos;s how to get started</h3>
          <ul className={styles.list}>
            {STEPS.map(({ icon: Icon, title, description, path }) => (
              <li key={title}>
                <button type="button" className={styles.step} onClick={() => navigate(path)}>
                  <span className={styles.stepIcon}>
                    <Icon size={18} />
                  </span>
                  <span className={styles.stepText}>
                    <span className={styles.stepTitle}>{title}</span>
                    <span className={styles.stepDescription}>{description}</span>
                  </span>
                  <ChevronRight size={16} className={styles.stepChevron} />
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.stepsNote}>
            Policies, leave, attendance and payroll are in the setup guide on your dashboard.
          </p>
        </div>

        <p className={styles.footerText}>No credit card required — cancel anytime.</p>

        <Button variant="primary" style={{ width: '100%' }} onClick={() => navigate('/')}>
          Set up my workspace
        </Button>
      </div>
    </div>
  );
};
