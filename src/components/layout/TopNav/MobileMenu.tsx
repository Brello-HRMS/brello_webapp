import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import { NavLinkPill } from './NavLinkPill';
import styles from './TopNav.module.scss';

import type { MenuItem } from '../../../features/sidebar/sidebarConfig';
import type { ActiveMenu } from '../../../features/sidebar/utils/navigation';

interface MobileMenuProps {
  items: MenuItem[];
  active: ActiveMenu;
  onClose: () => void;
  /** Shown instead of the menu, e.g. the WORK app's project list */
  children?: ReactNode;
}

/** The whole menu as one list, for screens too narrow for the menu bar */
export const MobileMenu = ({ items, active, onClose, children }: MobileMenuProps) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return createPortal(
    <div className={styles.drawerOverlay} onClick={onClose}>
      <div
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={`icon-button ${styles.drawerClose}`}
          aria-label="Close menu"
          onClick={onClose}
          autoFocus
        >
          <X size={20} />
        </button>
        {children ??
          items.map((item) => (
            <div key={item.label} className={styles.drawerGroup}>
              {item.children?.length ? (
                <>
                  <h2 className={styles.panelTitle}>{item.label}</h2>
                  {item.children.map((child) => (
                    <NavLinkPill
                      key={child.path}
                      label={child.label}
                      to={child.path}
                      isActive={child === active.child}
                      isLocked={child.isLocked}
                      className={styles.panelLink}
                      onNavigate={onClose}
                    />
                  ))}
                </>
              ) : (
                <NavLinkPill
                  label={item.label}
                  to={item.path}
                  isActive={item === active.item}
                  isLocked={item.isLocked}
                  className={styles.panelLink}
                  onNavigate={onClose}
                />
              )}
            </div>
          ))}
      </div>
    </div>,
    document.body,
  );
};
