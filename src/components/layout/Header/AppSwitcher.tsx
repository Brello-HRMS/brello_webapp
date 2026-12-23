import React, { useState } from 'react';
import { Kanban, LayoutGrid, Shield, User, Users, Wallet } from 'lucide-react';
import { toast } from 'react-toastify';

import { getAuthResponse } from '../../../utils/authUtils';
import { getCookie, setCookie } from '../../../utils/cookieUtils';
import { Popover } from '../../common/Popover';
import { switchApp } from '../../../features/auth/api/auth';
import { useAvailableApps } from '../../../features/auth/api/useAvailableApps';

import styles from './Header.module.scss';

const getAppIcon = (name: string) => {
  const lowerName = name.toLowerCase();
  if (lowerName.includes('admin')) return <Shield size={16} />;
  if (lowerName.includes('employee')) return <User size={16} />;
  if (lowerName.includes('work') || lowerName.includes('project')) return <Kanban size={16} />;
  if (lowerName.includes('hr')) return <Users size={16} />;
  if (lowerName.includes('payroll')) return <Wallet size={16} />;
  return <LayoutGrid size={16} />;
};

/** Same area in both apps: [admin path prefix, admin landing page, employee page] */
const EQUIVALENT_PAGES: Array<[string, string, string]> = [
  ['/leave', '/leave/requests', '/leave/me'],
  ['/attendance/holidays', '/attendance/holidays', '/holiday'],
  ['/attendance', '/attendance/daily', '/attendance/me'],
  ['/payroll', '/payroll/runs', '/payslips/me'],
  ['/reimbursement', '/reimbursement/list', '/reimbursement/me'],
  ['/announcements', '/announcements/list', '/announcements/me'],
  ['/organisation/policy', '/organisation/policy', '/policy'],
  ['/project/timesheet', '/project/timesheet', '/timesheet/me'],
  ['/project', '/project/projects', '/project/me'],
  ['/company-structure', '/company-structure', '/team'],
  ['/letter-management', '/letter-management/issued-letters', '/letters/me'],
];

/**
 * Where to land after switching apps: the same area in the other app when there
 * is one (e.g. admin Leave requests ↔ employee My leave), otherwise its home.
 */
const landingPathFor = (targetName: string, pathname: string): string => {
  const target = targetName.toUpperCase();
  if (target === 'WORK') return '/work';
  if (pathname.startsWith('/support')) return '/support';
  const isPrefix = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  if (target.includes('EMPLOYEE')) {
    return EQUIVALENT_PAGES.find(([admin]) => isPrefix(admin))?.[2] ?? '/dashboard';
  }
  if (target.includes('ADMIN')) {
    return EQUIVALENT_PAGES.find(([, , employee]) => isPrefix(employee))?.[1] ?? '/dashboard';
  }
  return '/dashboard';
};

export const AppSwitcher: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { data: apps = [] } = useAvailableApps();
  const authResponse = getAuthResponse();
  const currentAppId = authResponse?.data?.defaultAppId;

  const handleAppSwitch = async (appId: string) => {
    try {
      const response = await switchApp({ appId });
      const { data } = response;

      const targetApp = apps.find((a) => a.id === appId);
      const authResponseStr = getCookie('auth_response');
      if (authResponseStr && data) {
        const auth = JSON.parse(authResponseStr);
        auth.data.access_token = data.access_token;
        auth.data.defaultAppId = data.appId;
        setCookie('auth_response', JSON.stringify(auth));

        // A full load is needed so every query refetches with the new app's token.
        // Land on the same area in the other app where one exists.
        window.location.assign(landingPathFor(targetApp?.name ?? '', window.location.pathname));
      }
    } catch {
      toast.error('Failed to switch app');
    }
  };

  const appItems = apps.map((app) => ({
    title: app.name,
    icon: getAppIcon(app.name),
    action: () => handleAppSwitch(app.id),
    className: app.id === currentAppId ? styles.activeApp : '',
  }));

  if (apps.length <= 1) return null;

  return (
    <Popover
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      trigger={
        <button className="icon-button" aria-label="Switch App">
          <LayoutGrid size={20} />
        </button>
      }
      items={appItems}
      dropdownClassName={styles.appSwitcherDropdown}
    />
  );
};
