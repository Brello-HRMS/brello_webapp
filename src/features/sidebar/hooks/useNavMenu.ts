import { useMemo } from 'react';
import { CheckCheck, House } from 'lucide-react';

import { isAdminApp, isWorkApp } from '../../../utils/authUtils';
import { isPathLocked } from '../../../components/common/SetupGuard/SetupGuard';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';
import { useOrgSetupStatus } from '../../dashboard/hooks/useOrgSetupStatus';
import { getIconComponent } from '../utils/iconMapper';

import { useSidebarMenu } from './useSidebarMenu';

import type { MenuItem } from '../sidebarConfig';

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

/**
 * The menu for the current app. Grouping, names and order come from the server
 * (GET /menu); this adds setup locks and the two pages that aren't modules:
 * Home, for anyone without a Dashboard entry, and the Approvals inbox.
 */
export const useNavMenu = () => {
  const isAdmin = isAdminApp();
  const { data: menuResponse, isLoading, error, refetch } = useSidebarMenu();
  const { hasViewAccess: canSeeApprovals } = useModuleAccess(APPROVAL_MODULES);
  // Setup locks only apply in the admin app; don't fetch the status elsewhere
  const { data: setupData } = useOrgSetupStatus({ enabled: isAdmin });

  const items = useMemo<MenuItem[]>(() => {
    if (!menuResponse?.data?.length || isWorkApp()) return [];
    const isLocked = (path?: string) => isAdmin && isPathLocked(path, setupData);

    const menu = menuResponse.data.map((entry): MenuItem => {
      const children = entry.children?.map((child) => ({
        label: child.label,
        path: child.path ?? '',
        isLocked: isLocked(child.path ?? undefined),
      }));
      const path = entry.path || undefined;
      return {
        label: entry.label,
        icon: getIconComponent(entry.icon),
        area: entry.area === 'settings' ? 'settings' : 'main',
        path,
        children,
        isLocked: children?.length ? children.every((c) => c.isLocked) : isLocked(path),
      };
    });

    let dashboardIndex = menu.findIndex((i) => i.path === '/' || i.path === '/dashboard');
    if (dashboardIndex === -1) {
      menu.unshift({ label: 'Home', icon: House, area: 'main', path: '/dashboard' });
      dashboardIndex = 0;
    }
    if (isAdmin && canSeeApprovals) {
      menu.splice(dashboardIndex + 1, 0, {
        label: 'Approvals',
        icon: CheckCheck,
        area: 'main',
        path: '/approvals',
      });
    }
    return menu;
  }, [menuResponse, isAdmin, setupData, canSeeApprovals]);

  return { items, isLoading, isError: !!error, refetch };
};
