import { lazy, Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useNavMenu } from '../../features/sidebar/hooks/useNavMenu';
import { findActiveMenu } from '../../features/sidebar/utils/navigation';
import { SearchModal } from '../../features/search/components/SearchModal/SearchModal';
import { AssistantDrawer } from '../../features/assistant/components/AssistantDrawer';
import { useSearchStore } from '../../features/search/store/search.store';
import { Loader } from '../common/Loader/Loader';
import { SetupGuard } from '../common/SetupGuard/SetupGuard';
import { useNotificationStream } from '../../hooks/useNotificationStream';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { isAdminApp, isWorkApp } from '../../utils/authUtils';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import { useSubscription } from '../../features/billing/hooks';
import { SubscriptionStatus } from '../../features/billing/types';

import { Breadcrumbs, Header } from './Header';
import { MobileMenu, SubNav } from './TopNav';
import styles from './MainLayout.module.scss';

// Only the WORK app uses these; keep them out of every other app's first load.
const WorkNav = lazy(() =>
  import('../../features/work/components/layout/WorkNav').then((m) => ({ default: m.WorkNav })),
);
const WorkSidebarNav = lazy(() =>
  import('../../features/work/components/layout/WorkSidebarNav').then((m) => ({
    default: m.WorkSidebarNav,
  })),
);

export const MainLayout = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isWork = isWorkApp();
  const { items, isLoading: isMenuLoading, isError: isMenuError, refetch } = useNavMenu();
  const active = useMemo(() => findActiveMenu(items, pathname), [items, pathname]);
  // On a menu page the menu itself shows where you are
  const activePath = active.child?.path ?? active.item?.path;
  // One-page areas such as /support belong to a menu without being one of its pages
  const showSubNav = !!active.child || pathname.split('/').length > 2;
  // The path it was opened on: following a link closes it
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const closeMobileMenu = useCallback(() => setMobileMenuPath(null), []);
  const [readOnlyBlocked, setReadOnlyBlocked] = useState(false);
  // Selector: the layout doesn't re-render when search opens or closes
  const toggleModal = useSearchStore((s) => s.toggleModal);
  const { hasViewAccess: canViewBilling } = useModuleAccess(ModuleCode.BILLING_PLAN);
  const canCheckBilling = isAdminApp() && canViewBilling;
  const { data: subRes } = useSubscription({ enabled: canCheckBilling });

  useNotificationStream();

  useEffect(() => {
    const handleExpiredEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      setReadOnlyBlocked(true);
      showToast(
        detail?.message ||
          'Your subscription has expired. Only read access is available — renew your plan to make changes.',
        'error',
      );
    };
    window.addEventListener('brello:subscription-expired', handleExpiredEvent);
    return () => window.removeEventListener('brello:subscription-expired', handleExpiredEvent);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ⌘K is the common search shortcut; ⌘/ is kept for people used to it
      if ((e.metaKey || e.ctrlKey) && (e.key === '/' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        toggleModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [toggleModal]);

  const isExpiredStatus = subRes?.data?.subscription?.sub_status === SubscriptionStatus.EXPIRED;
  const showExpiredBanner = isExpiredStatus || (readOnlyBlocked && !subRes?.data?.subscription);

  // Work pages show where you are in their own header
  const showBreadcrumbs = pathname !== activePath && !pathname.startsWith('/work');

  const menuState = isWork ? (
    <Suspense fallback={null}>
      <WorkNav />
    </Suspense>
  ) : isMenuLoading ? (
    <Loader size="xs" />
  ) : isMenuError ? (
    <div className={styles.menuError} role="alert">
      <span>Couldn't load the menu.</span>
      <button type="button" onClick={() => void refetch()}>
        Try again
      </button>
    </div>
  ) : undefined;

  return (
    <div className={styles.layout}>
      <Header
        items={items}
        active={active}
        menuState={menuState}
        onOpenMobileMenu={() => setMobileMenuPath(pathname)}
      />
      {mobileMenuPath === pathname && (
        <MobileMenu items={items} active={active} onClose={closeMobileMenu}>
          {isWork ? (
            <Suspense fallback={null}>
              <WorkSidebarNav />
            </Suspense>
          ) : undefined}
        </MobileMenu>
      )}
      <div className={styles.body}>
        <div className={styles.content}>
          {showExpiredBanner && (
            <div className={styles.expiredBanner} data-testid="global-expired-banner">
              <span>
                <strong>Subscription Expired (Read-Only Mode):</strong> Creating, editing, or
                changing status is paused until you renew your plan.
              </span>
              {isAdminApp() && (
                <button
                  type="button"
                  className={styles.expiredBannerAction}
                  onClick={() => navigate('/billing/plan')}
                >
                  Renew Plan
                </button>
              )}
            </div>
          )}
          <main className={styles.main}>
            <div className={styles.location}>
              {showSubNav && <SubNav item={active.item} activeChild={active.child} />}
              {showBreadcrumbs && <Breadcrumbs />}
            </div>
            <SetupGuard>
              <Suspense
                fallback={
                  <div className={styles.routeFallback}>
                    <Loader />
                  </div>
                }
              >
                <Outlet />
              </Suspense>
            </SetupGuard>
          </main>
        </div>
      </div>
      <SearchModal />
      <AssistantDrawer />
    </div>
  );
};
