import {
  Bell,
  Bug,
  LifeBuoy,
  LogOut,
  Menu,
  Search,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import React, { useState, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { NotificationPanel } from '../../../features/notifications/components/NotificationPanel/NotificationPanel';
import { useUnreadCount } from '../../../features/notifications/hooks/useNotifications';
import profileAvatar from '../../../assets/image/dummy_profile.png';
import { Popover } from '../../common/Popover';
import { Logo } from '../../common/Logo/Logo';
import { useLogout } from '../../../features/auth/api/useLogout';
import { getAuthUser, isAdminApp, isWorkApp } from '../../../utils/authUtils';
import { useEmployeeDetail } from '../../../features/employee/hooks/useEmployeeDetail';
import { useSearchStore } from '../../../features/search/store/search.store';
import { MainNav, MenuPanel } from '../TopNav';

import { AppSwitcher } from './AppSwitcher';
import styles from './Header.module.scss';

import type { MenuItem } from '../../../features/sidebar/sidebarConfig';
import type { ActiveMenu } from '../../../features/sidebar/utils/navigation';

export interface HeaderProps {
  items: MenuItem[];
  active: ActiveMenu;
  /** Shown while the menu loads or when it failed */
  menuState?: React.ReactNode;
  onOpenMobileMenu: () => void;
}

/** App bar: logo, menu, settings and the personal actions */
export const Header: React.FC<HeaderProps> = ({ items, active, menuState, onOpenMobileMenu }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const { data: unreadCount = 0 } = useUnreadCount();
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

  const mainItems = useMemo(() => items.filter((i) => i.area === 'main'), [items]);
  const settingsItems = items.filter((i) => i.area === 'settings');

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
          <button
            type="button"
            className={`icon-button ${styles.menuButton}`}
            aria-label="Open menu"
            onClick={onOpenMobileMenu}
          >
            <Menu size={20} />
          </button>
          <Link
            to={isWorkApp() ? '/work' : '/dashboard'}
            className={styles.logo}
            aria-label="Brello home"
          >
            <Logo />
          </Link>
        </div>

        <div className={styles.navSection}>
          {menuState ?? <MainNav items={mainItems} activeItem={active.item} />}
        </div>

        <div className={styles.rightSection}>
          {settingsItems.length > 0 && (
            <div className={styles.settings}>
              <MenuPanel
                label="Settings"
                iconFirst
                triggerIcon={<Settings size={18} aria-hidden />}
                triggerClassName={`${styles.settingsButton} ${
                  active.item?.area === 'settings' ? styles.settingsActive : ''
                }`}
                groups={settingsItems.map((item) => ({
                  title: item.label,
                  items: (item.children ?? []).map((child) => ({
                    ...child,
                    isActive: child === active.child,
                  })),
                }))}
              />
            </div>
          )}
          <div className={styles.actions}>
            <AppSwitcher />
            <button
              className={`icon-button ${styles.searchButton}`}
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
              <button
                type="button"
                className={styles.profileWidget}
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
                aria-label={`Account: ${fullName}, ${designation}`}
                title={`${fullName} · ${designation}`}
              >
                <img src={avatarUrl} alt="" className={styles.avatar} />
              </button>
            }
            items={profileActionItems}
            header={
              <div className={styles.profileInfo}>
                <span className={styles.profileName}>{fullName}</span>
                <span className={styles.profileRole}>{designation}</span>
              </div>
            }
          />
        </div>
      </header>

      <NotificationPanel isOpen={isNotificationOpen} onClose={() => setIsNotificationOpen(false)} />
    </>
  );
};
