import { useRef } from 'react';

import { tabId, panelId, type ApprovalTabKey } from '../types';

import styles from './ApprovalTabs.module.scss';

export interface ApprovalTabItem {
  key: ApprovalTabKey;
  label: string;
  count: number;
  isLoading: boolean;
}

interface ApprovalTabsProps {
  tabs: ApprovalTabItem[];
  active: ApprovalTabKey;
  onChange: (tab: ApprovalTabKey) => void;
}

export const ApprovalTabs = ({ tabs, active, onChange }: ApprovalTabsProps) => {
  const refs = useRef<Partial<Record<ApprovalTabKey, HTMLButtonElement | null>>>({});

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    onChange(next.key);
    refs.current[next.key]?.focus();
  };

  return (
    <div className={styles.tabs} role="tablist" aria-label="Approval types">
      {tabs.map((tab, index) => {
        const selected = tab.key === active;
        return (
          <button
            key={tab.key}
            ref={(el) => {
              refs.current[tab.key] = el;
            }}
            type="button"
            role="tab"
            id={tabId(tab.key)}
            aria-selected={selected}
            aria-controls={panelId(tab.key)}
            tabIndex={selected ? 0 : -1}
            className={`${styles.tab} ${selected ? styles.active : ''}`}
            onClick={() => onChange(tab.key)}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            {tab.label}
            {!tab.isLoading && (
              <span
                className={`${styles.badge} ${tab.count > 0 ? styles.badgeOn : ''}`}
                aria-label={`${tab.count} pending`}
              >
                {tab.count > 99 ? '99+' : tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
