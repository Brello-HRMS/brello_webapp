import { useEffect, useRef } from 'react';

import { NavLinkPill } from './NavLinkPill';
import styles from './TopNav.module.scss';

import type { MenuItem, SubMenuItem } from '../../../features/sidebar/sidebarConfig';

interface SubNavProps {
  item?: MenuItem;
  activeChild?: SubMenuItem;
}

/** The pages of the open menu. Hidden when there is nothing to choose between. */
export const SubNav = ({ item, activeChild }: SubNavProps) => {
  const navRef = useRef<HTMLElement>(null);
  const activePath = activeChild?.path;

  // On a phone the row scrolls: bring the open page's pill into view
  useEffect(() => {
    const nav = navRef.current;
    const pill = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !pill) return;
    nav.scrollLeft = pill.offsetLeft - nav.offsetLeft - (nav.clientWidth - pill.offsetWidth) / 2;
  }, [activePath]);

  if (!item?.children || item.children.length < 2) return null;
  return (
    <nav className={styles.subNav} ref={navRef} aria-label={item.label}>
      {item.children.map((child) => (
        <NavLinkPill
          key={child.path}
          label={child.label}
          to={child.path}
          isActive={child === activeChild}
          isLocked={child.isLocked}
          className={styles.subPill}
        />
      ))}
    </nav>
  );
};
