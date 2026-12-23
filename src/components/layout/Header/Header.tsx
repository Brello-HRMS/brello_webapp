import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Globe,
  Bug,
  LifeBuoy,
  LogOut,
  Search,
  User as UserIcon,
} from 'lucide-react';
import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate, matchPath } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

import { adminRoutes } from '../../../routes/adminRoutes';
import { workRoutes } from '../../../routes/workRoutes';
import { employeeRoutes } from '../../../routes/employeeRoutes';
import { NotificationPanel } from '../../../features/notifications/components/NotificationPanel/NotificationPanel';
import { useUnreadCount } from '../../../features/notifications/hooks/useNotifications';
import profileAvatar from '../../../assets/image/dummy_profile.png';
import { Popover } from '../../common/Popover';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useLogout } from '../../../features/auth/api/useLogout';
import { getAuthUser, isAdminApp, isWorkApp } from '../../../utils/authUtils';
import { useEmployeeDetail } from '../../../features/employee/hooks/useEmployeeDetail';
import { useBreadcrumbStore } from '../../../store/breadcrumb.store';
import { useSearchStore } from '../../../features/search/store/search.store';

import { AppSwitcher } from './AppSwitcher';
import styles from './Header.module.scss';

/** Every route path, including nested WORK views, so their crumbs are clickable */
const ALL_ROUTES = [
  ...adminRoutes,
  ...employeeRoutes,
  ...workRoutes,
  ...workRoutes.flatMap((r) =>
    (r.children ?? [])
      .filter((c) => c.path && c.path !== '*')
      .map((c) => ({ path: `${r.path}/${c.path}` })),
  ),
]
  .map((r) => r.path)
  .filter(Boolean) as string[];

const ADMIN_MODULE_ROOTS: Record<string, string> = {
  organisation: '/organisation/profile',
  'letter-management': '/letter-management/issued-letters',
  employee: '/employee/directory',
  attendance: '/attendance/daily',
  leave: '/leave/requests',
  project: '/project/clients',
  payroll: '/payroll/listing',
  reimbursement: '/reimbursement/list',
  announcements: '/announcements/list',
  access: '/access/roles',
  billing: '/billing/plan',
  support: '/support',
  integration: '/integration/email',
  'offer-management': '/offer-management/candidate',
  'company-structure': '/company-structure',
};

const EMPLOYEE_MODULE_ROOTS: Record<string, string> = {
  employee: '/profile',
  attendance: '/attendance/me',
  project: '/project/me',
  payroll: '/payslips/me',
  reimbursement: '/reimbursement/me',
  announcements: '/announcements/me',
  leave: '/leave/me',
  letters: '/letters/me',
  support: '/support',
  'company-structure': '/team',
};

/** Crumb names for URL segments whose title-cased form doesn't read well */
const SEGMENT_LABELS: Record<string, string> = {
  listing: 'Employee salaries',
  runs: 'Payroll runs',
  'leave-config': 'Leave settings',
  'issued-letters': 'Issued letters',
};

/** URL segments that are record IDs (UUIDs or long numbers), not page names */
const ID_SEGMENT = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{3,})$/i;

const isValidPath = (pathToCheck: string) => {
  if (pathToCheck === '' || pathToCheck === '/' || pathToCheck === '/dashboard') return true;
  return ALL_ROUTES.some((routePath) =>
    matchPath({ path: `/${routePath}`, end: true }, pathToCheck),
  );
};

export interface HeaderProps {
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = () => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const { data: unreadCount = 0 } = useUnreadCount();
  const isDesktop = useMediaQuery('(min-width: 601px)');
  const location = useLocation();
  const navigate = useNavigate();
  const { mutate: logout } = useLogout();

  const authUser = getAuthUser();
  const { data: employeeResponse } = useEmployeeDetail(authUser?.id);
  const employeeDetails = employeeResponse?.data;

  const fullName = employeeDetails
    ? `${employeeDetails.firstName || ''} ${employeeDetails.lastName || ''}`.trim()
    : authUser
      ? `${authUser.first_name || ''} ${authUser.last_name || ''}`.trim()
      : 'User';

  const primaryRoleLabel = useMemo(() => {
    const roles = employeeDetails?.roles ?? [];
    const ownerRole = roles.find(
      (r) => r.code?.toUpperCase() === 'OWNER' || r.name?.toUpperCase() === 'OWNER',
    );
    if (ownerRole) return 'Owner';
    const nonEmployeeRole = roles.find((r) => r.name?.toUpperCase() !== 'EMPLOYEE');
    if (nonEmployeeRole) return nonEmployeeRole.name;
    return roles[0]?.name;
  }, [employeeDetails?.roles]);

  const designation =
    employeeDetails?.designation?.title ||
    employeeDetails?.profile?.designation ||
    primaryRoleLabel ||
    (isWorkApp() ? 'Work' : isAdminApp() ? 'Admin' : 'Employee');

  const avatarUrl = employeeDetails?.avatar || profileAvatar;
  const moduleRoots = isAdminApp() ? ADMIN_MODULE_ROOTS : EMPLOYEE_MODULE_ROOTS;

  // Detail pages register a readable name for the ID in their URL.
  const idLabels = useBreadcrumbStore((s) => s.labels);

  const { breadcrumbs, backPath, hasBack } = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);

    const formatSegment = (segment: string) => {
      const label = idLabels[segment] ?? SEGMENT_LABELS[segment];
      if (label) return label;
      // An ID the page hasn't named (yet): never show the raw value
      if (ID_SEGMENT.test(segment)) return 'Details';
      return segment
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    };

    const allCrumbs = segments.reduce<{ label: string; path: string; isClickable: boolean }[]>(
      (crumbs, segment, index) => {
        let cumulativePath = `/${segments.slice(0, index + 1).join('/')}`;
        let isClickable = isValidPath(cumulativePath);

        // Fallback for module roots that aren't valid explicit routes
        if (!isClickable && index === 0 && moduleRoots[segment]) {
          cumulativePath = moduleRoots[segment];
          isClickable = true;
        }

        return [...crumbs, { label: formatSegment(segment), path: cumulativePath, isClickable }];
      },
      [],
    );

    const clickableCrumbs = allCrumbs.filter((c) => c.isClickable);
    const hasBack = clickableCrumbs.length > 1;
    const backPath = hasBack ? clickableCrumbs[clickableCrumbs.length - 2].path : '/dashboard';

    if (allCrumbs.length <= 3) return { breadcrumbs: allCrumbs, backPath, hasBack };

    return {
      breadcrumbs: [
        allCrumbs[0],
        { label: '...', path: '', isClickable: false },
        allCrumbs[allCrumbs.length - 1],
      ],
      backPath,
      hasBack,
    };
  }, [location.pathname, moduleRoots, idLabels]);

  // Prefer real browser history so Back returns the user to wherever they
  // actually came from (e.g. dashboard, global search, a deep link). Only when
  // there is no in-app history (direct load / refresh) do we fall back to the
  // breadcrumb-derived parent path.
  const handleBack = () => {
    if (location.key && location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(backPath);
    }
  };

  const handleCrumbClick = (crumb: { path: string; isClickable: boolean }, isActive: boolean) => {
    if (crumb.isClickable && crumb.path && !isActive) {
      navigate(crumb.path);
    }
  };

  const openSearch = useSearchStore((s) => s.toggleModal);
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const profileActionItems = [
    {
      icon: <UserIcon size={16} />,
      title: 'My profile',
      action: () => {
        setIsProfileOpen(false);
        navigate('/profile');
      },
    },
    {
      icon: <LifeBuoy size={16} />,
      title: 'Help & support',
      action: () => {
        setIsProfileOpen(false);
        navigate('/support');
      },
    },
    {
      icon: <Bug size={16} />,
      title: 'Report a problem',
      action: () => {
        setIsProfileOpen(false);
        // Opens the form with the page the problem happened on attached
        const from = encodeURIComponent(`${location.pathname}${location.search}`);
        navigate(`/support?type=ISSUE_REPORT&new=1&from=${from}`);
      },
    },
    {
      icon: <LogOut size={16} />,
      title: 'Log out',
      action: () => {
        setIsProfileOpen(false);
        logout();
      },
    },
  ];

  return (
    <>
      <header className={styles.header}>
        <div className={styles.leftSection}>
          <AnimatePresence mode="popLayout">
            {hasBack && (
              <motion.div
                key="back-button"
                initial={{ opacity: 0, width: 0, x: -10 }}
                animate={{ opacity: 1, width: 'auto', x: 0 }}
                exit={{ opacity: 0, width: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                style={{ display: 'flex', alignItems: 'center', overflow: 'hidden' }}
              >
                <button
                  className="icon-button"
                  aria-label="Go Back"
                  onClick={handleBack}
                  style={{ flexShrink: 0 }}
                >
                  <ChevronLeft size={20} />
                </button>
                {isDesktop && <div className={styles.divider} style={{ flexShrink: 0 }} />}
              </motion.div>
            )}
          </AnimatePresence>

          <div className={styles.breadcrumbsContainer}>
            {isDesktop && <Globe size={18} className={styles.breadcrumbIcon} />}

            <AnimatePresence mode="popLayout">
              {breadcrumbs.map((crumb, index) => {
                const isActive = index === breadcrumbs.length - 1 && crumb.path !== '';
                return (
                  <motion.div
                    key={`${crumb.path}-${index}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                    className={styles.breadcrumbSegment}
                  >
                    {index > 0 && <ChevronRight size={16} className={styles.chevronIcon} />}
                    {(() => {
                      const isLinkable = crumb.isClickable && crumb.path !== '' && !isActive;
                      return (
                        <div
                          className={`${styles.breadcrumbPill} ${isActive ? styles.active : ''} ${
                            isLinkable ? styles.clickable : ''
                          }`}
                          onClick={() => handleCrumbClick(crumb, isActive)}
                          role={isLinkable ? 'link' : undefined}
                          tabIndex={isLinkable ? 0 : undefined}
                          onKeyDown={(e) => {
                            if (isLinkable && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              handleCrumbClick(crumb, isActive);
                            }
                          }}
                          style={isLinkable ? { cursor: 'pointer' } : undefined}
                        >
                          {crumb.label}
                        </div>
                      );
                    })()}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        <div className={styles.rightSection}>
          <div className={styles.actions}>
            <AppSwitcher />
            {/* <ThemeCustomizer /> */}

            <button
              className={`icon-button ${styles.settingsButton}`}
              aria-label="Search"
              title={`Search (${isMac ? '⌘' : 'Ctrl'}+K)`}
              onClick={openSearch}
            >
              <Search size={20} />
            </button>

            {/* The bell stays visible on every screen size so unread items are never hidden */}
            <button
              className={`icon-button ${styles.notificationButton}`}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              onClick={() => setIsNotificationOpen(true)}
            >
              <div className={styles.notificationWrapper}>
                <Bell size={20} />
                {unreadCount > 0 && <span className={styles.notificationDot} />}
              </div>
            </button>
          </div>

          <Popover
            isOpen={isProfileOpen}
            setIsOpen={setIsProfileOpen}
            trigger={
              <div
                className={styles.profileWidget}
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
              >
                <img src={avatarUrl} alt={fullName} className={styles.avatar} />
                <div className={styles.profileInfo}>
                  <span className={styles.profileName}>{fullName}</span>
                  <span className={styles.profileRole}>{designation}</span>
                </div>
                <ChevronDown
                  size={20}
                  className={`${styles.profileChevron} ${isProfileOpen ? styles.isOpen : ''}`}
                />
              </div>
            }
            items={profileActionItems}
          />
        </div>
      </header>

      <NotificationPanel isOpen={isNotificationOpen} onClose={() => setIsNotificationOpen(false)} />
    </>
  );
};
