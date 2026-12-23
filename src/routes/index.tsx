import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Navigate, redirect } from 'react-router-dom';

import { getCookie } from '../utils/cookieUtils';
import { MainLayout } from '../components/layout/MainLayout';
import { AuthLayout } from '../features/auth/components/AuthLayout/AuthLayout';
import { Login } from '../features/auth/components/Login/Login';
import { RegisterForm } from '../features/auth/components/Register/RegisterForm';
import { LeadForm } from '../features/auth/components/Lead/LeadForm';
import { WelcomeScreen } from '../features/auth/components/Welcome/WelcomeScreen';
import { OtpForm } from '../features/auth/components/OtpForm/OtpForm';

import { adminRoutes } from './adminRoutes';
import { employeeRoutes } from './employeeRoutes';
import { workRoutes } from './workRoutes';

const OfferPortalPage = lazy(() => import('../pages/offer-portal/OfferPortalPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

const isAuthenticated = () => {
  const authResponse = getCookie('auth_response');
  if (authResponse) {
    try {
      const parsed = JSON.parse(authResponse);
      return !!parsed?.data?.access_token;
    } catch {
      return false;
    }
  }
  return false;
};

const protectedLoader = () => {
  if (!isAuthenticated()) {
    return redirect('/auth/login');
  }
  return null;
};

const publicLoader = () => {
  if (isAuthenticated()) {
    return redirect('/');
  }
  return null;
};

const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthLayout />,
    loader: publicLoader,
    children: [
      { path: 'login', element: <Login /> },
      { path: 'register', element: <RegisterForm /> },
      { path: 'otp', element: <OtpForm /> },
      { path: 'lead', element: <LeadForm /> },
      { path: '', element: <Navigate to="login" replace /> },
    ],
  },
  {
    path: '/auth/welcome',
    element: <WelcomeScreen />,
  },
  // ── Public: Candidate Offer Portal (no auth) ──────────────────────────────
  {
    path: '/offer/portal/:token',
    element: (
      <Suspense fallback={<div style={{ padding: '24px', color: '#6b7280' }}>Loading...</div>}>
        <OfferPortalPage />
      </Suspense>
    ),
  },

  {
    path: '/',
    element: <MainLayout />,
    loader: protectedLoader,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      ...adminRoutes,
      ...employeeRoutes,
      ...workRoutes,
      {
        path: '*',
        element: (
          <Suspense fallback={null}>
            <NotFoundPage />
          </Suspense>
        ),
      },
    ],
  },
]);

export const AppRouter = () => {
  return <RouterProvider router={router} />;
};
