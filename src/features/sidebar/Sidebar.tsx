import { lazy, Suspense, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCheck, Search, Command, PanelLeftClose, PanelRightClose } from 'lucide-react';
import { useLocation } from 'react-router-dom';

import { useSearchStore } from '../search/store/search.store';
import { isAdminApp, isWorkApp } from '../../utils/authUtils';
import { useOrgSetupStatus } from '../dashboard/hooks/useOrgSetupStatus';
import { isPathLocked } from '../../components/common/SetupGuard/SetupGuard';
import { Logo } from '../../components/common/Logo/Logo';
import { Loader } from '../../components/common/Loader/Loader';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './Sidebar.module.scss';
import { NavItem } from './components/NavItem';
import { useSidebarMenu } from './hooks/useSidebarMenu';
import { getIconComponent } from './utils/iconMapper';

import type { MenuItem } from './sidebarConfig';

// Only the WORK app uses it; keep it out of every other app's first load.
const WorkSidebarNav = lazy(() =>
  import('../work/components/layout/WorkSidebarNav').then((m) => ({ default: m.WorkSidebarNav })),
);

export interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

/** Modules whose approvals appear in the Approvals inbox */
const APPROVAL_MODULES = [
  ModuleCode.LEAVE_REQUESTS,
  ModuleCode.ATTENDANCE,
  ModuleCode.ATTENDANCE_DAILY,
  ModuleCode.REIMBURSEMENT,
  ModuleCode.PROJECT_TIMESHEET,
  ModuleCode.OFFER_CANDIDATES,
  ModuleCode.OFFER_APPROVALS,
];

export const Sidebar = ({ isCollapsed, setIsCollapsed }: SidebarProps) => {
  const [openMenus, setOpenMenus] = useState<string[]>([]);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [isHeaderHovered, setIsHeaderHovered] = useState(false);
  const location = useLocation();
  const { data: menuResponse, isLoading, error, refetch } = useSidebarMenu();
  const { hasViewAccess: canSeeApprovals } = useModuleAccess(APPROVAL_MODULES);
  // Setup locks only apply in the admin app; don't fetch the status elsewhere
  const { data: setupData } = useOrgSetupStatus({ enabled: isAdminApp() });
  // Selector: re-render only if the action changes, not on every open/close
  const openModal = useSearchStore((s) => s.openModal);

  const isAdmin = isAdminApp();

  const MENU_ITEMS: MenuItem[] = useMemo(() => {
    if (!menuResponse?.data?.length) return [];
    const items: MenuItem[] = menuResponse.data.map((item) => {
      const children = item.children
        ?.filter(
          (child) =>
            child.path !== '/billing/payments' &&
            child.path !== '/admin/billing/history' &&
            child.label !== 'Payment History' &&
            !(item.label === 'Employee' && child.label === 'Profile'),
        )
        .map((child) => {
          const childPath = child.path || '';
          return {
            label: child.label,
            path: childPath,
            actions: child.actions,
            isLocked: isAdmin ? isPathLocked(childPath, setupData) : false,
          };
        });

      const itemPath = item.path || undefined;
      const isLocked = children?.length
        ? children.every((c) => c.isLocked)
        : isAdmin
          ? isPathLocked(itemPath, setupData)
          : false;

      return {
        label: item.label,
        icon: getIconComponent(item.icon),
        path: itemPath,
        actions: item.actions,
        children,
        isLocked,
      };
    });

    // The Approvals inbox is a webapp page across modules, not a server menu module:
    // show it right after the dashboard for anyone who can see one of its queues.
    if (isAdmin && canSeeApprovals) {
      const approvals: MenuItem = { label: 'Approvals', icon: CheckCheck, path: '/approvals' };
      const dashboardIndex = items.findIndex((i) => i.path === '/' || i.path === '/dashboard');
      items.splice(dashboardIndex + 1, 0, approvals);
    }
    return items;
  }, [menuResponse, isAdmin, setupData, canSeeApprovals]);

  const toggleMenu = (label: string) => {
    if (isCollapsed) return;
    setOpenMenus((prev) => (prev.includes(label) ? [] : [label]));
  };

  const isActive = (path?: string) => {
    if (!path) return false;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const isParentActive = (item: MenuItem) => {
    if (item.path && isActive(item.path)) return true;
    return item.children?.some((child) => isActive(child.path)) ?? false;
  };

  const showLoading = isLoading;
  const showError = !!error;

  return (
    <aside className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : styles.expanded}`}>
      <div
        className={styles.header}
        onMouseEnter={() => setIsHeaderHovered(true)}
        onMouseLeave={() => setIsHeaderHovered(false)}
      >
        <div
          className={styles.logo}
          onClick={() => setIsCollapsed(!isCollapsed)}
          style={{ cursor: 'pointer' }}
        >
          <AnimatePresence mode="wait">
            {isCollapsed && isHeaderHovered ? (
              <motion.div
                key="icon"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                style={{ display: 'flex' }}
              >
                <PanelRightClose size={24} color="#6b7280" />
              </motion.div>
            ) : (
              <motion.div
                key="logo"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                style={{ display: 'flex' }}
              >
                <Logo showWordmark={false} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!isCollapsed && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={styles.brandName}
          >
            Brello
          </motion.span>
        )}
        {!isCollapsed && (
          <button
            aria-label="Toggle Navigation"
            className={styles.collapseBtn}
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            <PanelLeftClose size={20} />
          </button>
        )}
      </div>

      {!isCollapsed && (
        <div className={styles.searchContainer}>
          <button className={styles.searchWrapper} onClick={openModal} aria-label="Open search">
            <Search size={16} />
            <span className={styles.searchPlaceholder}>Search</span>
            <div className={styles.shortcut}>
              <Command size={14} /> K
            </div>
          </button>
        </div>
      )}

      <nav className={styles.nav}>
        {isWorkApp() ? (
          <Suspense fallback={null}>
            <WorkSidebarNav isCollapsed={isCollapsed} />
          </Suspense>
        ) : showLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <Loader size="xs" />
          </div>
        ) : showError ? (
          <div className={styles.menuError} role="alert">
            <span>Couldn't load the menu.</span>
            <button type="button" onClick={() => void refetch()}>
              Try again
            </button>
          </div>
        ) : (
          MENU_ITEMS.map((item) => (
            <NavItem
              key={item.label}
              item={item}
              isCollapsed={isCollapsed}
              isOpen={openMenus.includes(item.label)}
              isActive={isActive}
              isParentActive={isParentActive}
              onToggle={toggleMenu}
              hoveredMenu={hoveredMenu}
              setHoveredMenu={setHoveredMenu}
              isLocked={item.isLocked}
            />
          ))
        )}
      </nav>
    </aside>
  );
};
