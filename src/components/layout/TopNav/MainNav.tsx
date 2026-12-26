import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { targetPath } from '../../../features/sidebar/utils/navigation';

import { MenuPanel } from './MenuPanel';
import { NavLinkPill } from './NavLinkPill';
import styles from './TopNav.module.scss';

import type { MenuItem } from '../../../features/sidebar/sidebarConfig';

interface MainNavProps {
  items: MenuItem[];
  activeItem?: MenuItem;
}

/** Room kept for the "More" pill when not everything fits */
const MORE_WIDTH = 96;
const GAP = 2;

/**
 * The menu bar. Entries that don't fit move into "More", measured from a hidden
 * copy so the result is right for any label length, zoom or window width.
 */
export const MainNav = ({ items, activeItem }: MainNavProps) => {
  const navRef = useRef<HTMLElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const measure = measureRef.current;
    if (!nav || !measure || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const widths = [...measure.children].map((el) => el.getBoundingClientRect().width + GAP);
      const available = nav.clientWidth - 8;
      if (widths.reduce((sum, w) => sum + w, 0) <= available) {
        setVisibleCount(widths.length);
        return;
      }
      let used = MORE_WIDTH;
      let count = 0;
      while (count < widths.length && used + widths[count] <= available) {
        used += widths[count];
        count += 1;
      }
      setVisibleCount(count);
    };
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(measure);
    return () => observer.disconnect();
  }, [items]);

  const visible = items.slice(0, visibleCount);
  const hidden = items.slice(visibleCount);
  const isHiddenActive = !!activeItem && hidden.includes(activeItem);

  return (
    <nav className={styles.nav} aria-label="Main menu" ref={navRef}>
      <div className={styles.measure} ref={measureRef} aria-hidden>
        {items.map((item) => (
          <span key={item.label} className={styles.pill}>
            {item.label}
          </span>
        ))}
      </div>
      <div className={styles.pills}>
        {visible.map((item) => (
          <NavLinkPill
            key={item.label}
            label={item.label}
            to={targetPath(item)}
            isActive={item === activeItem}
            isLocked={item.isLocked}
          />
        ))}
        {hidden.length > 0 && (
          <MenuPanel
            label="More"
            groups={[
              {
                items: hidden.map((item) => ({
                  label: item.label,
                  path: targetPath(item) ?? '',
                  isLocked: item.isLocked,
                  isActive: item === activeItem,
                })),
              },
            ]}
            triggerClassName={`${styles.pill} ${isHiddenActive ? styles.active : ''}`}
            triggerIcon={<ChevronDown size={14} aria-hidden />}
          />
        )}
      </div>
    </nav>
  );
};
