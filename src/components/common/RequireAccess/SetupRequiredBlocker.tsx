import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, ArrowRight } from 'lucide-react';

import { useSetupStepAccess } from '../../../features/dashboard/hooks/useSetupStepAccess';

import styles from './SetupRequiredBlocker.module.scss';

import type { MissingDependency } from '../SetupGuard/SetupGuard';

interface SetupRequiredBlockerProps {
  missingDeps?: MissingDependency[];
}

export const SetupRequiredBlocker: React.FC<SetupRequiredBlockerProps> = ({ missingDeps = [] }) => {
  const navigate = useNavigate();
  const access = useSetupStepAccess();

  return (
    <div className={styles.container}>
      <div className={styles.iconWrapper}>
        <Lock size={32} />
      </div>
      <h2 className={styles.title}>Module Locked</h2>
      <p className={styles.description}>
        {missingDeps.length > 0
          ? 'This page opens once these setup steps are done:'
          : "This module is currently unavailable. Please complete your organization's foundational setup from the dashboard before accessing other features."}
      </p>
      {missingDeps.length > 0 && (
        <div className={styles.depsList}>
          {missingDeps.map((dep) =>
            access[dep.key] ? (
              <button
                key={dep.key}
                type="button"
                className={styles.depItemBtn}
                onClick={() => navigate(dep.path)}
              >
                <span>Complete {dep.label}</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <p key={dep.key} className={styles.description}>
                {dep.label}: ask an administrator who manages it to finish this step.
              </p>
            ),
          )}
        </div>
      )}
      <button className={styles.dashboardBtn} onClick={() => navigate('/dashboard')}>
        <ArrowLeft size={16} />
        Return to Dashboard
      </button>
    </div>
  );
};
