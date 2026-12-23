import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

import { capitalize } from '../../utils/stringUtils';

import styles from './ToastMessage.module.scss';

export type SnackbarSeverity = 'success' | 'error' | 'warning' | 'info';

export interface SnackbarProps {
  message: string;
  severity: SnackbarSeverity;
  action?: { label: string; onClick: () => void };
}

const iconMap: Record<SnackbarSeverity, typeof Info> = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const ToastMessage: React.FC<SnackbarProps> = ({ message, severity = 'success', action }) => {
  const Icon = iconMap[severity];
  return (
    <div className={styles.container}>
      <div className={styles.messageContainer}>
        <div className={`${styles.iconContainer} ${styles[severity]}`}>
          <Icon size={20} aria-hidden />
        </div>
        <div className={styles.textContainer}>
          <h4>{capitalize(severity)}</h4>
          <p>{message}</p>
        </div>
        {action && (
          <button type="button" className={styles.action} onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
};

export default ToastMessage;
