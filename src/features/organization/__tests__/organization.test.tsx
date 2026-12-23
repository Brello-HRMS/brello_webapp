import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as documentsApi from '../../../api/documents';
import * as orgApi from '../api';
import { OrgCompanyCard } from '../components/OrgCompanyCard/OrgCompanyCard';
import { OrgContactCard } from '../components/OrgContactCard/OrgContactCard';
import { OrgAddressCard } from '../components/OrgAddressCard/OrgAddressCard';
import { OrgProfileHeader } from '../components/OrgProfileHeader/OrgProfileHeader';
import OrganizationProfilePage from '../../../pages/organization/OrganizationProfilePage';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ReactNode } from 'react';
import type { OrganizationProfile } from '../types';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../../../api/documents', () => ({
  getDocumentSignedUrl: vi.fn(),
  uploadDocumentUrl: vi.fn(),
  uploadDocumentData: vi.fn(),
}));

vi.mock('../../../utils/authUtils', () => ({
  getOrganizationId: vi.fn(() => 'org-1'),
}));

const mockAccess = vi.hoisted(() => ({ hasEditAccess: true }));
vi.mock('../../../hooks/useModuleAccess', () => ({
  useModuleAccess: () => ({ ...mockAccess, isLoading: false }),
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const okResponse = <T,>(data: T) => ({ success: true, data, timestamp: '2026-03-01' }) as never;

function makeWrapper(initialEntry = '/organization') {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleProfile: OrganizationProfile = {
  id: 'prof-1',
  name: 'Brello Technologies Pvt Ltd',
  email: 'hello@brello.co.in',
  phone: '+91 9876543210',
  gst_no: '29ABCDE1234F1Z5',
  domain: 'https://brello.co.in',
  registration_no: 'CIN-123456',
  address: '100 Feet Road, Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  zip_code: '560038',
  country: 'India',
  logo_id: null,
  industry_type_id: 'ind-1',
  organization_id: 'org-1',
  enterprise_id: 'ent-1',
  logo: null,
  industry_type: { id: 'ind-1', name: 'Software & IT', code: 'IT' },
  organization: {
    id: 'org-1',
    name: 'Brello',
    subdomain: 'brello',
    enterprise_id: 'ent-1',
    created_at: '2025-01-15T00:00:00Z',
  },
  created_at: '2025-01-15T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

describe('Organization Feature API, Cards & Profile Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls getOrgProfile, updateOrgProfile, and getOrgStats API endpoints', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse(sampleProfile));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse(sampleProfile));

    const profileRes = await orgApi.getOrgProfile('org-1');
    expect(profileRes.data.name).toBe('Brello Technologies Pvt Ltd');
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/organization-profiles/organization/org-1'),
    );

    await orgApi.updateOrgProfile('prof-1', { city: 'Mumbai' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/organization-profiles/prof-1'),
      { city: 'Mumbai' },
    );

    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ employee_count: 42 }));
    const statsRes = await orgApi.getOrgStats('org-1');
    expect(statsRes.data.employee_count).toBe(42);
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/organizations/org-1/stats'),
    );
  });

  it('renders OrganizationProfilePage error state and populated state with billing navigation', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Network error'));

    const WrapperErr = makeWrapper();
    const { unmount } = render(
      <WrapperErr>
        <OrganizationProfilePage />
      </WrapperErr>,
    );

    await waitFor(() => {
      expect(screen.getByText("Couldn't load the organisation profile")).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/organization-profiles/organization/org-1')) {
        return okResponse(sampleProfile);
      }
      if (url.includes('/organizations/org-1/stats')) {
        return okResponse({ employee_count: 48 });
      }
      if (url.includes('/industry-types')) {
        return okResponse([{ id: 'ind-1', name: 'Software & IT', code: 'IT' }]);
      }
      return okResponse([]);
    });

    const Wrapper = makeWrapper('/organization');
    render(
      <Wrapper>
        <Routes>
          <Route path="/organization" element={<OrganizationProfilePage />} />
          <Route path="/billing/plan" element={<div>Billing Plan Page</div>} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Brello' })).toBeInTheDocument();
      expect(screen.getByText('brello.brello.co.in')).toBeInTheDocument();
      expect(screen.getByText('Legal name: Brello Technologies Pvt Ltd')).toBeInTheDocument();
      expect(screen.getByText('48')).toBeInTheDocument();
      expect(screen.getByText(/100 Feet Road, Indiranagar, Bengaluru/)).toBeInTheDocument();
    });

    // Users with edit access see Edit on every card and can change the logo
    expect(screen.getAllByRole('button', { name: /^Edit$/i })).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Change company logo/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /View plan/i }));
    await waitFor(() => {
      expect(screen.getByText('Billing Plan Page')).toBeInTheDocument();
    });
  });

  it('hides edit controls from users without edit permission', async () => {
    mockAccess.hasEditAccess = false;
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/organization-profiles/organization/org-1')) {
        return okResponse(sampleProfile);
      }
      return okResponse({ employee_count: 3 });
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OrganizationProfilePage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Brello' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /^Edit$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Change company logo/i })).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    mockAccess.hasEditAccess = true;
  });

  it('edits and saves OrgCompanyCard, OrgContactCard, and OrgAddressCard', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse([{ id: 'ind-1', name: 'Software & IT', code: 'IT' }]),
    );
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse(sampleProfile));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OrgCompanyCard profile={sampleProfile} />
        <OrgContactCard profile={sampleProfile} />
        <OrgAddressCard profile={sampleProfile} />
      </Wrapper>,
    );

    const editButtons = screen.getAllByRole('button', { name: /Edit/i });
    expect(editButtons).toHaveLength(3);

    // Edit Company Details
    fireEvent.click(editButtons[0]);
    fireEvent.change(screen.getByDisplayValue('Brello Technologies Pvt Ltd'), {
      target: { value: 'Brello Tech Inc' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/organization-profiles/prof-1'),
        expect.objectContaining({ name: 'Brello Tech Inc' }),
      );
    });

    // Edit Contact Info
    fireEvent.click(editButtons[1]);
    fireEvent.change(screen.getByDisplayValue('hello@brello.co.in'), {
      target: { value: 'support@brello.co.in' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/organization-profiles/prof-1'),
        { email: 'support@brello.co.in', phone: '+91 9876543210' },
      );
    });

    // Edit Address
    fireEvent.click(editButtons[2]);
    fireEvent.change(screen.getByDisplayValue('Bengaluru'), {
      target: { value: 'Pune' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/organization-profiles/prof-1'),
        expect.objectContaining({ city: 'Pune', country: 'India' }),
      );
    });
  });

  it('validates and uploads organization logo in OrgProfileHeader', async () => {
    vi.mocked(documentsApi.uploadDocumentUrl).mockResolvedValue({
      success: true,
      data: { documentId: 'logo-doc-1', uploadUrl: 'https://upload.local' },
      timestamp: '2026-03-01',
    } as never);
    vi.mocked(documentsApi.uploadDocumentData).mockResolvedValue({} as never);
    vi.mocked(documentsApi.getDocumentSignedUrl).mockResolvedValue({
      data: { url: 'https://cdn.local/logo.png' },
    } as never);
    vi.mocked(apiClient.patch).mockResolvedValue(
      okResponse({ ...sampleProfile, logo_id: 'logo-doc-1' }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OrgProfileHeader profile={sampleProfile} />
      </Wrapper>,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;

    // Invalid non-image file
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [textFile] } });
    expect(showToast).toHaveBeenCalledWith('Only image files are supported', 'error');

    // Valid PNG logo upload
    const pngFile = new File(['pngdata'], 'logo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await waitFor(() => {
      expect(documentsApi.uploadDocumentUrl).toHaveBeenCalledWith(
        expect.objectContaining({
          folderType: 'ORGANIZATION_LOGO',
          originalName: 'logo.png',
        }),
      );
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/organization-profiles/prof-1'),
        { logo_id: 'logo-doc-1' },
      );
      expect(screen.getByAltText('Company logo')).toHaveAttribute(
        'src',
        'https://cdn.local/logo.png',
      );
    });
  });
});
