import { Suspense, useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';

import { Sidebar } from '../../features/sidebar/Sidebar';
import { SearchModal } from '../../features/search/components/SearchModal/SearchModal';
import { AssistantDrawer } from '../../features/assistant/components/AssistantDrawer';
import { useSearchStore } from '../../features/search/store/search.store';
import { Loader } from '../common/Loader/Loader';
import { SetupGuard } from '../common/SetupGuard/SetupGuard';
import { useNotificationStream } from '../../hooks/useNotificationStream';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { isAdminApp } from '../../utils/authUtils';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import { useSubscription } from '../../features/billing/hooks';
import { SubscriptionStatus } from '../../features/billing/types';

import { Header } from './Header';
import styles from './MainLayout.module.scss';

export const MainLayout = () => {
  const navigate = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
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

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');

    const handleMediaQueryChange = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) {
        setIsSidebarCollapsed(true);
      }
    };

    handleMediaQueryChange(mediaQuery);

    mediaQuery.addEventListener('change', handleMediaQueryChange);
    return () => mediaQuery.removeEventListener('change', handleMediaQueryChange);
  }, []);

  const isExpiredStatus = subRes?.data?.subscription?.sub_status === SubscriptionStatus.EXPIRED;
  const showExpiredBanner = isExpiredStatus || (readOnlyBlocked && !subRes?.data?.subscription);

  return (
    <div className={styles.layout}>
      <Sidebar isCollapsed={isSidebarCollapsed} setIsCollapsed={setIsSidebarCollapsed} />
      <div className={styles.contentWrapper}>
        <Header
          isSidebarCollapsed={isSidebarCollapsed}
          toggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        />
        {showExpiredBanner && (
          <div className={styles.expiredBanner} data-testid="global-expired-banner">
            <span>
              <strong>Subscription Expired (Read-Only Mode):</strong> Creating, editing, or changing
              status is paused until you renew your plan.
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
      <SearchModal />
      <AssistantDrawer />
    </div>
  );
};
