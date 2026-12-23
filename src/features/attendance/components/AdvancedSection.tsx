import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import styles from './AdvancedSection.module.scss';

interface AdvancedSectionProps {
  title?: string;
  /** One-line summary of the current advanced values, shown while collapsed. */
  summary?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/** Collapsible "More options" block for settings most people never change. */
export const AdvancedSection: React.FC<AdvancedSectionProps> = ({
  title = 'Advanced',
  summary,
  defaultOpen = false,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <div className={styles.section}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((v) => !v)}
      >
        <span className={styles.titleGroup}>
          <span className={styles.title}>{title}</span>
          {!isOpen && summary && <span className={styles.summary}>{summary}</span>}
        </span>
        <ChevronDown size={16} className={`${styles.chevron} ${isOpen ? styles.open : ''}`} />
      </button>
      {isOpen && (
        <div id={contentId} className={styles.content}>
          {children}
        </div>
      )}
    </div>
  );
};
