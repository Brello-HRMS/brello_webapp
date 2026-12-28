import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ChevronDown, ChevronUp, Check, ArrowRight } from 'lucide-react';

import { useOrgSetupStatus } from '../../hooks/useOrgSetupStatus';
import { useSetupStepAccess } from '../../hooks/useSetupStepAccess';
import {
  SETUP_GUIDE_COLLAPSED_KEY,
  SETUP_GUIDE_DISMISSED_KEY,
  SETUP_STEPS,
} from '../../config/setupSteps';

import styles from './SetupGuide.module.scss';

/**
 * Setup checklist shown at the top of the admin dashboard until every step is
 * done. Collapsing and dismissing are both remembered on this device.
 */
export const SetupGuide: React.FC = () => {
  const { data, isLoading } = useOrgSetupStatus();
  const access = useSetupStepAccess();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem(SETUP_GUIDE_COLLAPSED_KEY) === 'true',
  );
  const [isDismissed, setIsDismissed] = useState(
    () => localStorage.getItem(SETUP_GUIDE_DISMISSED_KEY) === 'true',
  );

  if (isLoading || !data || isDismissed || data.completionPercentage >= 100) {
    return null;
  }

  const toggleCollapsed = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem(SETUP_GUIDE_COLLAPSED_KEY, String(next));
  };

  const dismiss = () => {
    setIsDismissed(true);
    localStorage.setItem(SETUP_GUIDE_DISMISSED_KEY, 'true');
  };

  // Only the steps this person can open: HR is not asked to set up payroll.
  const steps = SETUP_STEPS.filter((s) => access[s.key]);
  if (steps.length === 0 || steps.every((s) => data.steps[s.key])) return null;
  const done = steps.filter((s) => data.steps[s.key]).length;
  const nextStep = steps.find((s) => !data.steps[s.key]);
  const percentage = (done / steps.length) * 100;

  return (
    <section className={styles.container} aria-label="Setup guide">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h2>Finish setting up Brello</h2>
          <span className={styles.progressText}>
            {done} of {steps.length} done
          </span>
        </div>
        <div className={styles.actions}>
          {nextStep && (
            <button
              type="button"
              className={styles.nextButton}
              onClick={() => navigate(nextStep.path)}
            >
              Next: {nextStep.title}
              <ArrowRight size={14} />
            </button>
          )}
          <button
            type="button"
            className={styles.iconButton}
            onClick={toggleCollapsed}
            aria-label={isCollapsed ? 'Show all steps' : 'Hide steps'}
            title={isCollapsed ? 'Show all steps' : 'Hide steps'}
          >
            {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={dismiss}
            aria-label="Dismiss setup guide"
            title="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className={styles.progressBarBg}>
        <div className={styles.progressBarFill} style={{ width: `${percentage}%` }} />
      </div>

      {!isCollapsed && (
        <ol className={styles.steps}>
          {steps.map((step, index) => {
            const completed = data.steps[step.key];
            return (
              <li key={step.key}>
                <button
                  type="button"
                  className={`${styles.stepItem} ${completed ? styles.stepDone : ''}`}
                  onClick={() => navigate(step.path)}
                >
                  <span
                    className={`${styles.stepIcon} ${completed ? styles.completed : styles.pending}`}
                  >
                    {completed ? <Check size={12} strokeWidth={3} /> : index + 1}
                  </span>
                  <span className={styles.stepText}>{step.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
