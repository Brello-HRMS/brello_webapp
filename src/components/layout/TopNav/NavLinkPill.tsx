import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';

import styles from './TopNav.module.scss';

interface NavLinkPillProps {
  label: string;
  to?: string;
  isActive: boolean;
  isLocked?: boolean;
  className?: string;
  onNavigate?: () => void;
}

/** One menu entry. Locked entries stay visible but explain why they don't open. */
export const NavLinkPill = ({
  label,
  to,
  isActive,
  isLocked = false,
  className = styles.pill,
  onNavigate,
}: NavLinkPillProps) => {
  if (isLocked || !to) {
    return (
      <span
        className={`${className} ${styles.locked}`}
        aria-disabled="true"
        title="Finish the company setup first"
      >
        {label}
        <Lock size={12} aria-hidden />
      </span>
    );
  }
  return (
    <Link
      to={to}
      className={`${className} ${isActive ? styles.active : ''}`}
      aria-current={isActive ? 'page' : undefined}
      onClick={onNavigate}
    >
      {label}
    </Link>
  );
};
