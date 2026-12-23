import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, Clock, Receipt } from 'lucide-react';

import styles from './QuickActions.module.scss';

const ACTIONS = [
  { label: 'Apply leave', icon: CalendarPlus, path: '/leave/me' },
  { label: 'Log time', icon: Clock, path: '/timesheet/me' },
  { label: 'Claim expense', icon: Receipt, path: '/reimbursement/me' },
];

/** One-click shortcuts to the things employees do most. */
export const QuickActions: React.FC = () => {
  const navigate = useNavigate();
  return (
    <nav className={styles.row} aria-label="Quick actions">
      {ACTIONS.map(({ label, icon: Icon, path }) => (
        <button key={label} type="button" className={styles.action} onClick={() => navigate(path)}>
          <span className={styles.icon}>
            <Icon size={18} strokeWidth={1.8} />
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
};
