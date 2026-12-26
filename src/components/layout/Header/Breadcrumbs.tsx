import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocation, useNavigate, matchPath } from 'react-router-dom';

import { adminRoutes } from '../../../routes/adminRoutes';
import { workRoutes } from '../../../routes/workRoutes';
import { employeeRoutes } from '../../../routes/employeeRoutes';
import { isAdminApp } from '../../../utils/authUtils';
import { useBreadcrumbStore } from '../../../store/breadcrumb.store';

import styles from './Breadcrumbs.module.scss';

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

/**
 * Back button and trail, shown on pages below a menu page (a person, a payroll
 * run, a project). Menu pages don't need one: the menu shows where you are.
 */
export const Breadcrumbs = () => {
  const location = useLocation();
  const navigate = useNavigate();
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

        // /leave/me is the leave page itself, not a page below it
        if (crumbs[crumbs.length - 1]?.path === cumulativePath) return crumbs;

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

  if (!hasBack) return null;

  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <button type="button" className={styles.back} aria-label="Go back" onClick={handleBack}>
        <ChevronLeft size={18} />
      </button>
      {breadcrumbs.map((crumb, index) => {
        const isActive = index === breadcrumbs.length - 1 && crumb.path !== '';
        const isLinkable = crumb.isClickable && crumb.path !== '' && !isActive;
        return (
          <span key={`${crumb.path}-${index}`} className={styles.segment}>
            {index > 0 && <ChevronRight size={14} className={styles.chevron} aria-hidden />}
            {isLinkable ? (
              <button
                type="button"
                className={styles.link}
                onClick={() => handleCrumbClick(crumb, isActive)}
              >
                {crumb.label}
              </button>
            ) : (
              <span
                className={isActive ? styles.current : styles.text}
                aria-current={isActive ? 'page' : undefined}
              >
                {crumb.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
};
