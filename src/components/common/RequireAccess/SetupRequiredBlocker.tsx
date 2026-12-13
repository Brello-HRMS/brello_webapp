import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, ArrowRight } from 'lucide-react';

import styles from './SetupRequiredBlocker.module.scss';

import type { MissingDependency } from '../SetupGuard/SetupGuard';

interface SetupRequiredBlockerProps {
  missingDeps?: MissingDependency[];
}

export const SetupRequiredBlocker: React.FC<SetupRequiredBlockerProps> = ({ missingDeps = [] }) => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className={styles.iconWrapper}>
        <Lock size={32} />
      </div>
      <h2 className={styles.title}>Module Locked</h2>
      <p className={styles.description}>
        {missingDeps.length > 0
          ? 'This module depends on prerequisite setup steps that have not been completed by the organization owner yet:'
          : "This module is currently unavailable. Please complete your organization's foundational setup from the dashboard before accessing other features."}
      </p>
      {missingDeps.length > 0 && (
        <div className={styles.depsList}>
          {missingDeps.map((dep) => (
            <button
              key={dep.key}
              type="button"
              className={styles.depItemBtn}
              onClick={() => navigate(dep.path)}
            >
              <span>Complete {dep.label}</span>
              <ArrowRight size={14} />
            </button>
          ))}
        </div>
      )}
      <button className={styles.dashboardBtn} onClick={() => navigate('/dashboard')}>
        <ArrowLeft size={16} />
        Return to Dashboard
      </button>
    </div>
  );
};
