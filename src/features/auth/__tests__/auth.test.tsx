import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as authApi from '../api/auth';
import { useLogout } from '../api/useLogout';
import { Login } from '../components/Login/Login';
import { OtpForm } from '../components/OtpForm/OtpForm';
import { LeadForm } from '../components/Lead/LeadForm';
import { RegisterForm } from '../components/Register/RegisterForm';
import { WelcomeScreen } from '../components/Welcome/WelcomeScreen';
import { showToast } from '../../ToastFeature/ShowToast';
import { getCookie, setCookie } from '../../../utils/cookieUtils';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const okResponse = <T,>(data: T) => data as never;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function LocationInspector({ testId }: { testId: string }) {
  const location = useLocation();
  return <div data-testid={testId}>{JSON.stringify(location.state)}</div>;
}

function LogoutTrigger() {
  const { mutate } = useLogout();
  return (
    <button type="button" onClick={() => mutate()}>
      Logout
    </button>
  );
}

describe('Auth Feature API & Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = 'auth_response=; Max-Age=0; Path=/';
  });

  it('calls all auth API endpoints with expected paths and payloads', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ success: true, data: [] }));

    await authApi.registerLead({
      email: 'ada@brello.io',
      first_name: 'Ada',
      last_name: 'Lovelace',
      phone: '9876543210',
      plan_id: 'plan-1',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/leads/register'),
      expect.objectContaining({ email: 'ada@brello.io', plan_id: 'plan-1' }),
    );

    await authApi.verifyOtp({ email: 'ada@brello.io', otp: '123456' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/leads/verify-otp'), {
      email: 'ada@brello.io',
      otp: '123456',
    });

    await authApi.loginWithOTP({ email: 'ada@brello.io' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/login/send-otp'), {
      email: 'ada@brello.io',
    });

    await authApi.verifyLoginOtp({
      email: 'ada@brello.io',
      otp: '654321',
      device_fingerprint: 'admin_panel',
    });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/login/verify-otp'), {
      email: 'ada@brello.io',
      otp: '654321',
      device_fingerprint: 'admin_panel',
    });

    await authApi.setupCompany({
      name: 'Brello Labs',
      subdomain: 'brello-labs',
      business_type_id: 'ind-1',
      user_id: 'user-1',
    });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/organizations/setup'), {
      name: 'Brello Labs',
      subdomain: 'brello-labs',
      business_type_id: 'ind-1',
      user_id: 'user-1',
    });

    await authApi.getIndustryTypes();
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/industry-types'));

    await authApi.logout();
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/logout'));

    await authApi.resendOtp({ email: 'ada@brello.io', purpose: 'LOGIN' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/resend-otp'), {
      email: 'ada@brello.io',
      purpose: 'LOGIN',
    });

    await authApi.switchApp({ appId: 'app-hrms' });
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/switch-app'), {
      appId: 'app-hrms',
    });

    await authApi.getAvailableApps();
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/auth/apps'));
  });

  it('validates email in Login form, sends OTP, and navigates to /auth/otp', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));
    const qc = makeQueryClient();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/auth/login']}>
          <Routes>
            <Route path="/auth/login" element={<Login />} />
            <Route path="/auth/otp" element={<LocationInspector testId="otp-target" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const emailInput = screen.getByPlaceholderText('example@company.com');
    const submitBtn = screen.getByRole('button', { name: /Send code/i });
    expect(submitBtn).toBeDisabled();

    fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
    await waitFor(() => {
      expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/auth/register',
    );

    fireEvent.change(emailInput, { target: { value: 'ada@brello.io' } });
    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
    });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/login/send-otp'), {
        email: 'ada@brello.io',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('otp-target')).toHaveTextContent(
        JSON.stringify({ email: 'ada@brello.io', resource: 'login' }),
      );
    });
    expect(showToast).toHaveBeenCalledWith('Code sent. Check your email.', 'success');
  });

  it('displays error message when Login OTP request fails', async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new Error('Account not found'));
    const qc = makeQueryClient();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/auth/login']}>
          <Routes>
            <Route path="/auth/login" element={<Login />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText('example@company.com'), {
      target: { value: 'missing@brello.io' },
    });

    const submitBtn = screen.getByRole('button', { name: /Send code/i });
    await waitFor(() => expect(submitBtn).not.toBeDisabled());
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Account not found')).toBeInTheDocument();
    });
    // Shown inline once, not repeated in a toast.
    expect(showToast).not.toHaveBeenCalledWith('Account not found', 'error');
  });

  it('redirects OtpForm to /auth/register when email state is missing', async () => {
    const qc = makeQueryClient();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/auth/otp']}>
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/auth/register" element={<div>Register Redirect Target</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Register Redirect Target')).toBeInTheDocument();
    });
  });

  it('submits 6-digit login OTP, persists cookie without refresh_token, and navigates to /dashboard', async () => {
    const loginResp = {
      success: true,
      data: {
        access_token: 'tok-123',
        refresh_token: 'secret-refresh-tok',
        expires_in: 3600,
        defaultAppId: 'hrms',
        availableApps: [{ id: 'hrms', name: 'HRMS', priority: 1 }],
        setup_required: false,
        user: {
          id: 'u-1',
          email: 'ada@brello.io',
          first_name: 'Ada',
          last_name: 'Lovelace',
          enterprise_id: 'ent-1',
          organization_id: 'org-1',
          is_platform_admin: false,
        },
      },
      timestamp: '2026-01-01',
    };
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(loginResp));
    const qc = makeQueryClient();

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/auth/otp', state: { email: 'ada@brello.io', resource: 'login' } },
          ]}
        >
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/dashboard" element={<div>Dashboard Target</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(6);

    '123456'.split('').forEach((digit, idx) => {
      fireEvent.change(inputs[idx], { target: { value: digit } });
    });

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login/verify-otp'),
        {
          email: 'ada@brello.io',
          otp: '123456',
          device_fingerprint: 'admin_panel',
        },
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Dashboard Target')).toBeInTheDocument();
    });

    const savedCookie = getCookie('auth_response');
    expect(savedCookie).toBeTruthy();
    const parsed = JSON.parse(savedCookie as string) as { data: Record<string, unknown> };
    expect(parsed.data.access_token).toBe('tok-123');
    expect(parsed.data.refresh_token).toBeUndefined();
  });

  it('blocks platform admin from logging in via OtpForm and navigates setup_required to /auth/lead', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      okResponse({
        success: true,
        data: {
          access_token: 'tok-admin',
          refresh_token: 'ref-admin',
          expires_in: 3600,
          defaultAppId: 'hrms',
          availableApps: [],
          setup_required: false,
          user: {
            id: 'u-admin',
            email: 'admin@brello.io',
            first_name: 'Sys',
            last_name: 'Admin',
            enterprise_id: null,
            organization_id: null,
            is_platform_admin: true,
          },
        },
        timestamp: '2026-01-01',
      }),
    );

    const qc = makeQueryClient();
    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/auth/otp', state: { email: 'admin@brello.io', resource: 'login' } },
          ]}
        >
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/dashboard" element={<div>Dashboard Target</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const inputs = screen.getAllByRole('textbox');
    '111222'.split('').forEach((digit, idx) => {
      fireEvent.change(inputs[idx], { target: { value: digit } });
    });

    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith(
        'Platform admins should log in via the Platform Admin app.',
        'error',
      );
    });
    expect(screen.queryByText('Dashboard Target')).not.toBeInTheDocument();
    unmount();

    vi.mocked(apiClient.post).mockResolvedValueOnce(
      okResponse({
        success: true,
        data: {
          access_token: 'tok-setup',
          refresh_token: 'ref-setup',
          expires_in: 3600,
          defaultAppId: 'hrms',
          availableApps: [],
          setup_required: true,
          user: {
            id: 'u-setup',
            email: 'new@brello.io',
            first_name: 'New',
            last_name: 'Founder',
            enterprise_id: null,
            organization_id: null,
            is_platform_admin: false,
          },
        },
        timestamp: '2026-01-01',
      }),
    );

    render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/auth/otp', state: { email: 'new@brello.io', resource: 'login' } },
          ]}
        >
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/auth/lead" element={<LocationInspector testId="lead-target" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const inputs2 = screen.getAllByRole('textbox');
    '654321'.split('').forEach((digit, idx) => {
      fireEvent.change(inputs2[idx], { target: { value: digit } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('lead-target')).toHaveTextContent(
        JSON.stringify({ userId: 'u-setup' }),
      );
    });
  });

  it('renders LeadForm, loads industries, validates subdomain, and submits company setup', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: [{ id: 'ind-1', name: 'Technology' }],
        timestamp: '2026-01-01',
      }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({
        success: true,
        data: { access_token: 'tok-org', refresh_token: 'ref-org', setup_required: false },
        timestamp: '2026-01-01',
      }),
    );

    render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[{ pathname: '/auth/lead', state: { userId: 'u-42' } }]}>
          <Routes>
            <Route path="/auth/lead" element={<LeadForm />} />
            <Route path="/auth/welcome" element={<WelcomeScreen />} />
            <Route path="/" element={<div>Workspace Home</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Select an industry/i })).not.toBeDisabled();
    });

    fireEvent.change(screen.getByPlaceholderText('Company name'), {
      target: { value: 'Acme Corp' },
    });
    // The workspace address is generated from the company name.
    await waitFor(() => {
      expect(screen.getByText('acme-corp')).toBeInTheDocument();
    });

    // It can still be changed, and is validated.
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.change(screen.getByPlaceholderText('acme-inc'), {
      target: { value: 'INVALID_SUBDOMAIN' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create workspace/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Use lowercase letters, numbers and hyphens only (e.g. acme-inc)'),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('acme-inc'), {
      target: { value: 'acme-corp' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Select an industry/i }));
    fireEvent.click(screen.getByText('Technology'));
    fireEvent.click(screen.getByRole('button', { name: /Create workspace/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/organizations/setup'), {
        name: 'Acme Corp',
        subdomain: 'acme-corp',
        business_type_id: 'ind-1',
        user_id: 'u-42',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Welcome to Brello!')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Set up my workspace/i }));
    await waitFor(() => {
      expect(screen.getByText('Workspace Home')).toBeInTheDocument();
    });
  });

  it('clears auth cookie and query cache on useLogout', async () => {
    setCookie('auth_response', JSON.stringify({ data: { access_token: 'tok-abc' } }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));

    const qc = makeQueryClient();
    qc.setQueryData(['profile'], { name: 'Ada' });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<LogoutTrigger />} />
            <Route path="/auth/login" element={<div>Login Page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/auth/logout'));
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });

    expect(getCookie('auth_response')).toBeNull();
    expect(qc.getQueryData(['profile'])).toBeUndefined();
  });

  it('resolves plan_id from the URL query in RegisterForm without rendering a plan selector', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: { id: 'plan-std', name: 'Standard', price: 99, enterprise_id: 'ent-1' },
      }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));

    const qc = makeQueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/auth/register?plan_id=plan-std']}>
          <Routes>
            <Route path="/auth/register" element={<RegisterForm />} />
            <Route path="/auth/otp" element={<LocationInspector testId="otp-reg" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/^Plan$/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/plans/plan-std'));
    });
    await new Promise((r) => setTimeout(r, 0));

    fireEvent.change(container.querySelector('input[name="firstName"]')!, {
      target: { value: 'Ada' },
    });
    fireEvent.change(container.querySelector('input[name="lastName"]')!, {
      target: { value: 'Lovelace' },
    });
    fireEvent.change(container.querySelector('input[name="email"]')!, {
      target: { value: 'ada@acme.io' },
    });
    fireEvent.change(container.querySelector('input[name="phone"]')!, {
      target: { value: '9876543210' },
    });
    fireEvent.click(container.querySelector('#terms')!);
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/leads/register'),
        expect.objectContaining({
          email: 'ada@acme.io',
          plan_id: 'plan-std',
          enterprise_id: 'ent-1',
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('otp-reg')).toHaveTextContent(
        JSON.stringify({ email: 'ada@acme.io', resource: 'register' }),
      );
    });
  });

  it('validates terms checkbox on RegisterForm and 00:XXs timer on OtpForm', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: { id: 'plan-free', name: 'Free', price: 0, enterprise_id: null },
      }),
    );

    const qc = makeQueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/auth/register?plan_id=plan-free']}>
          <Routes>
            <Route path="/auth/register" element={<RegisterForm />} />
            <Route path="/auth/otp" element={<OtpForm />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(container.querySelector('input[name="firstName"]')).toBeInTheDocument(),
    );

    expect(container.querySelector('input[name="password"]')).not.toBeInTheDocument();

    fireEvent.change(container.querySelector('input[name="firstName"]')!, {
      target: { value: 'Ada' },
    });
    fireEvent.change(container.querySelector('input[name="lastName"]')!, {
      target: { value: 'Lovelace' },
    });
    fireEvent.change(container.querySelector('input[name="email"]')!, {
      target: { value: 'ada@acme.io' },
    });
    fireEvent.change(container.querySelector('input[name="phone"]')!, {
      target: { value: '9876543210' },
    });
    expect(screen.getByRole('link', { name: 'Terms of service' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/terms$/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(screen.getByText(/Agree to the terms to continue/i)).toBeInTheDocument();
    });

    render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[{ pathname: '/auth/otp', state: { email: 'ada@acme.io' } }]}>
          <OtpForm />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/Resend code in 00:29s/i)).toBeInTheDocument();
    expect(screen.getByText('Verify your email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change it' })).toBeInTheDocument();
  });

  it('signs people in when they verify the sign-up code: no second login code', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({
        success: true,
        data: {
          access_token: 'acc',
          user: {
            id: 'u-new',
            email: 'ada@acme.io',
            first_name: 'Ada',
            last_name: '',
            enterprise_id: null,
            organization_id: null,
          },
          expires_in: 900,
          defaultAppId: '',
          availableApps: [],
          setup_required: true,
        },
      }),
    );

    const { container } = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/auth/otp', state: { email: 'ada@acme.io', resource: 'register' } },
          ]}
        >
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/auth/lead" element={<LocationInspector testId="lead-state" />} />
            <Route path="/auth/login" element={<div>Login Page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const inputs = container.querySelectorAll('input');
    '123456'.split('').forEach((digit, idx) => {
      fireEvent.change(inputs[idx], { target: { value: digit } });
    });

    await waitFor(() => {
      expect(screen.getByTestId('lead-state')).toHaveTextContent('u-new');
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/leads/verify-otp'),
      expect.objectContaining({ email: 'ada@acme.io', otp: '123456' }),
    );
    expect(apiClient.post).not.toHaveBeenCalledWith(
      expect.stringContaining('/auth/login/send-otp'),
      expect.anything(),
    );
    expect(getCookie('auth_response')).toBeTruthy();
  });

  it('falls back to the login page if verification returns no session', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));

    const { container } = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/auth/otp', state: { email: 'ada@acme.io', resource: 'register' } },
          ]}
        >
          <Routes>
            <Route path="/auth/otp" element={<OtpForm />} />
            <Route path="/auth/login" element={<div>Login Page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const inputs = container.querySelectorAll('input');
    '123456'.split('').forEach((digit, idx) => {
      fireEvent.change(inputs[idx], { target: { value: digit } });
    });

    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
  });

  it('lets people sign up without a last name or phone', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({ data: { id: 'plan-1', name: 'Free', enterprise_id: null } }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));

    const { container } = render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={['/auth/register?plan_id=plan-1']}>
          <Routes>
            <Route path="/auth/register" element={<RegisterForm />} />
            <Route path="/auth/otp" element={<div>OTP Page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.change(container.querySelector('input[name="firstName"]')!, {
      target: { value: 'Ada' },
    });
    fireEvent.change(container.querySelector('input[name="email"]')!, {
      target: { value: 'ada@acme.io' },
    });
    fireEvent.click(container.querySelector('input[name="agreeToTerms"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(screen.getByText('OTP Page')).toBeInTheDocument();
    });
    const body = vi
      .mocked(apiClient.post)
      .mock.calls.find(([url]) => String(url).includes('/leads/register'))?.[1] as Record<
      string,
      unknown
    >;
    expect(body.first_name).toBe('Ada');
    expect(body.last_name).toBeUndefined();
    expect(body.phone).toBeUndefined();
  });
  it('creates the workspace without an industry', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({ success: true, data: [{ id: 'ind-1', name: 'Technology' }] }),
    );
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({
        success: true,
        data: { access_token: 'tok-org', refresh_token: 'ref-org', setup_required: false },
      }),
    );

    render(
      <QueryClientProvider client={makeQueryClient()}>
        <MemoryRouter initialEntries={[{ pathname: '/auth/lead', state: { userId: 'u-42' } }]}>
          <Routes>
            <Route path="/auth/lead" element={<LeadForm />} />
            <Route path="/auth/welcome" element={<div>Welcome</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText('Company name'), {
      target: { value: 'Acme Corp' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create workspace/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/organizations/setup'), {
        name: 'Acme Corp',
        subdomain: 'acme-corp',
        business_type_id: undefined,
        user_id: 'u-42',
      });
    });
  });
});
