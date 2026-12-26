import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useOnClickOutside } from '../../../hooks/useOnClickOutside';

import { NavLinkPill } from './NavLinkPill';
import styles from './TopNav.module.scss';

export interface PanelGroup {
  title?: string;
  items: { label: string; path: string; isLocked?: boolean; isActive: boolean }[];
}

interface MenuPanelProps {
  label: string;
  groups: PanelGroup[];
  triggerClassName: string;
  triggerIcon: ReactNode;
  iconFirst?: boolean;
}

/** A button that opens grouped links: "Settings", and "More" on narrow screens */
export const MenuPanel = ({
  label,
  groups,
  triggerClassName,
  triggerIcon,
  iconFirst = false,
}: MenuPanelProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setIsOpen(false), []);
  useOnClickOutside(ref, close);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  return (
    <div className={styles.panelWrap} ref={ref}>
      <button
        type="button"
        ref={triggerRef}
        className={triggerClassName}
        aria-expanded={isOpen}
        aria-label={label}
        onClick={() => setIsOpen((open) => !open)}
      >
        {iconFirst && triggerIcon}
        <span className={styles.triggerLabel}>{label}</span>
        {!iconFirst && triggerIcon}
      </button>
      {isOpen && (
        <div className={styles.panel}>
          {groups.map((group, index) => (
            <div key={group.title ?? index} className={styles.panelGroup}>
              {group.title && <h2 className={styles.panelTitle}>{group.title}</h2>}
              {group.items.map((item) => (
                <NavLinkPill
                  key={item.label}
                  label={item.label}
                  to={item.path}
                  isActive={item.isActive}
                  isLocked={item.isLocked}
                  className={styles.panelLink}
                  onNavigate={close}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
