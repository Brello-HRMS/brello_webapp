import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as offerApi from '../api/offer.api';
import * as candidateApi from '../api/offerCandidate.api';
import * as templateApi from '../api/offerTemplate.api';
import * as portalApi from '../api/offerPortal.api';
import { OfferStatusBadge } from '../components/OfferStatusBadge/OfferStatusBadge';
import { AddCandidateModal } from '../components/AddCandidateModal/AddCandidateModal';
import OfferCandidatesPage from '../../../pages/offer-management/OfferCandidatesPage';
import OfferApprovalsPage from '../../../pages/offer-management/OfferApprovalsPage';
import OfferSettingsPage from '../../../pages/offer-management/OfferSettingsPage';
import OfferAnalyticsPage from '../../../pages/offer-management/OfferAnalyticsPage';
import OfferPortalPage from '../../../pages/offer-portal/OfferPortalPage';
import { ModuleCode, ActionCode } from '../../../enum/modules';

import type { ReactNode } from 'react';
import type { Offer, OfferCandidate } from '../types/offerTypes';

const { mockPublicClient } = vi.hoisted(() => ({
  mockPublicClient: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: { response: { use: vi.fn() } },
  },
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    ...actual,
    default: {
      ...actual.default,
      create: vi.fn(() => mockPublicClient),
    },
  };
});

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const okResponse = <T,>(data: T) => ({ success: true, data, timestamp: '2026-03-01' }) as never;

function makeWrapper(initialEntry = '/offer-management') {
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

const sampleCandidate: OfferCandidate = {
  id: 'cand-1',
  organization_id: 'org-1',
  first_name: 'Aarav',
  last_name: 'Sharma',
  email: 'aarav@example.com',
  phone: '+91 9876543210',
  current_company: 'Acme',
  current_designation: 'SDE',
  experience_years: 4,
  applied_for: 'Senior Engineer',
  resume_url: null,
  recruiter_id: null,
  recruiter_notes: null,
  onboarding_documents: null,
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

const sampleOffer: Offer = {
  id: 'offer-1',
  organization_id: 'org-1',
  candidate_id: 'cand-1',
  candidate: sampleCandidate,
  offer_number: 'OFF-2026-001',
  offer_status: 'PENDING_APPROVAL',
  current_version: 1,
  template_id: 'tpl-1',
  position: 'Senior Engineer',
  department_id: null,
  designation_id: null,
  employment_type: 'FULL_TIME',
  joining_date: '2026-04-15',
  reporting_manager_id: null,
  work_mode: 'HYBRID',
  work_location: 'Bengaluru',
  office_address: null,
  probation_days: 90,
  notice_period_days: 60,
  salary_structure_id: null,
  ctc_annual: 2400000,
  monthly_take_home: 150000,
  salary_components: [{ name: 'Basic', amount: 1200000, type: 'fixed' }],
  policy_ids: [],
  expiry_days: 7,
  sent_at: null,
  expires_at: null,
  viewed_at: null,
  accepted_at: null,
  rejected_at: null,
  withdrawn_at: null,
  synced_at: null,
  synced_employee_id: null,
  rejection_reason: null,
  candidate_comment: null,
  custom_letter_html: null,
  requires_approval: true,
  current_approval_step: 1,
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

describe('Offer Management Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls offer, candidate, template, and portal API endpoints accurately', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse([]));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleOffer));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse(sampleOffer));
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ id: 'tpl-1' }));

    await offerApi.getOffers({ offer_status: 'SENT', page: 1, limit: 20 });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers'),
      {
        params: { offer_status: 'SENT', page: 1, limit: 20 },
      },
    );

    await offerApi.getOffer('offer-1');
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers/offer-1'),
    );

    await offerApi.createOffer({ candidate_id: 'cand-1', template_id: 'tpl-1' });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers'),
      { candidate_id: 'cand-1', template_id: 'tpl-1' },
    );

    await offerApi.updateOffer('offer-1', { policy_ids: ['p-1'] });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers/offer-1'),
      { policy_ids: ['p-1'] },
    );

    await offerApi.sendOffer('offer-1', { change_summary: 'Initial release' });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers/offer-1/send'),
      { change_summary: 'Initial release' },
    );

    await offerApi.withdrawOffer('offer-1', { reason: 'Role closed' });
    await offerApi.extendOfferExpiry('offer-1', { extra_days: 5 });
    await offerApi.syncOffer('offer-1');
    await offerApi.linkEmployeeToOffer('offer-1', 'emp-99');
    await offerApi.getOfferTimeline('offer-1');
    await offerApi.getOfferVersions('offer-1');
    await offerApi.submitForApproval('offer-1');
    await offerApi.approveOfferStep('offer-1', 'LGTM');
    await offerApi.rejectOfferStep('offer-1', 'Too high');
    await offerApi.getPendingApprovals();
    await offerApi.getOfferSettings();
    await offerApi.updateOfferSettings({ offer_prefix: 'BRL', offer_expiry_days: 10 });
    await offerApi.getOfferAnalytics();

    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers/offer-1/link-employee'),
      { employee_id: 'emp-99' },
    );
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/settings'),
      { offer_prefix: 'BRL', offer_expiry_days: 10 },
    );

    await candidateApi.getOfferCandidates({ search: 'Aarav' });
    await candidateApi.getOfferCandidate('cand-1');
    await candidateApi.createOfferCandidate({
      first_name: 'Aarav',
      last_name: 'Sharma',
      email: 'aarav@example.com',
    });
    await candidateApi.updateOfferCandidate('cand-1', { phone: '9999999999' });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/candidates/cand-1'),
    );

    await templateApi.getOfferTemplates({ template_status: 'PUBLISHED' });
    await templateApi.getOfferTemplate('tpl-1');
    await templateApi.createOfferTemplate({ name: 'SWE Offer' });
    await templateApi.updateOfferTemplate('tpl-1', { name: 'SWE Offer v2' });
    await templateApi.publishOfferTemplate('tpl-1');
    await templateApi.duplicateOfferTemplate('tpl-1');
    await templateApi.archiveOfferTemplate('tpl-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/templates/tpl-1'),
    );

    mockPublicClient.get.mockResolvedValue(okResponse({ offer: sampleOffer }));
    mockPublicClient.post.mockResolvedValue(okResponse({ accepted_pdf_url: 'https://pdf' }));
    await portalApi.getPortalOffer('tok-1');
    await portalApi.acceptOffer('tok-1');
    await portalApi.rejectOffer('tok-1', 'COMPENSATION', 'Low base');
    await portalApi.requestOfferChanges('tok-1', {
      expected_salary: 2800000,
      comments: 'Please revise',
    });
    const docFile = new File(['abc'], 'pan.pdf', { type: 'application/pdf' });
    await portalApi.uploadOnboardingDocument('tok-1', 'PAN Card', docFile);
    expect(mockPublicClient.get).toHaveBeenCalledWith('/offer-portal/tok-1');
    expect(mockPublicClient.post).toHaveBeenCalledWith('/offer-portal/accept', {
      access_token: 'tok-1',
    });
    expect(mockPublicClient.post).toHaveBeenCalledWith(
      '/offer-portal/tok-1/documents',
      expect.any(FormData),
      expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } }),
    );
  });

  it('renders OfferStatusBadge labels for offer lifecycle statuses', () => {
    const { rerender } = render(<OfferStatusBadge status="PENDING_APPROVAL" />);
    expect(screen.getByText('Pending Approval')).toBeInTheDocument();

    rerender(<OfferStatusBadge status="NEGOTIATING" />);
    expect(screen.getByText('Negotiating')).toBeInTheDocument();

    rerender(<OfferStatusBadge status="SYNCED" />);
    expect(screen.getByText('Synced')).toBeInTheDocument();
  });

  it('validates and submits AddCandidateModal', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleCandidate));
    const onClose = vi.fn();
    const Wrapper = makeWrapper();

    render(
      <Wrapper>
        <AddCandidateModal isOpen onClose={onClose} />
      </Wrapper>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add Candidate/i }));
    await waitFor(() => {
      expect(screen.getByText('First name is required')).toBeInTheDocument();
      expect(screen.getByText('Last name is required')).toBeInTheDocument();
      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('John'), { target: { value: 'Aarav' } });
    fireEvent.change(screen.getByPlaceholderText('Doe'), { target: { value: 'Sharma' } });
    fireEvent.change(screen.getByPlaceholderText('john.doe@example.com'), {
      target: { value: 'aarav@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Software Engineer'), {
      target: { value: 'Senior Engineer' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Add Candidate/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/offer-management/candidates'),
        expect.objectContaining({
          first_name: 'Aarav',
          last_name: 'Sharma',
          email: 'aarav@example.com',
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders OfferCandidatesPage empty state and KanbanBoard navigation to offer detail', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/offer-management/candidates')) return okResponse([]);
      if (url.includes('/offer-management/offers')) return okResponse({ data: [], meta: {} });
      return okResponse([]);
    });

    const Wrapper = makeWrapper('/offer-management');
    const { unmount } = render(
      <Wrapper>
        <OfferCandidatesPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('No candidates yet')).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.OFFER_CANDIDATES, action_code: ActionCode.CREATE },
        ]);
      }
      if (url.includes('/offer-management/candidates')) return okResponse([sampleCandidate]);
      if (url.includes('/offer-management/offers')) {
        return okResponse({ data: [sampleOffer], meta: { total: 1 } });
      }
      return okResponse([]);
    });

    const Wrapper2 = makeWrapper('/offer-management');
    render(
      <Wrapper2>
        <Routes>
          <Route path="/offer-management" element={<OfferCandidatesPage />} />
          <Route path="/offer-management/offers/:id" element={<div>Offer Detail Route</div>} />
        </Routes>
      </Wrapper2>,
    );

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
      expect(screen.getByText('OFF-2026-001')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Aarav Sharma'));
    await waitFor(() => {
      expect(screen.getByText('Offer Detail Route')).toBeInTheDocument();
    });
  });

  it('renders OfferApprovalsPage and executes approve and reject workflows', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse([
        {
          step: {
            id: 'step-1',
            offer_id: 'offer-1',
            role_name: 'HR Head',
            approver_id: 'user-1',
            step_order: 1,
            approval_status: 'PENDING',
            comment: null,
            actioned_at: null,
          },
          offer: sampleOffer,
        },
      ]),
    );
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ ok: true }));

    const Wrapper = makeWrapper('/offer-management/approvals');
    render(
      <Wrapper>
        <OfferApprovalsPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
      expect(screen.getByText(/HR Head/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Approve/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/offer-management/offers/offer-1/approval/approve'),
        { comment: undefined },
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Reject/i }));
    await waitFor(() => {
      expect(screen.getByText('Reject offer')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Compensation exceeds budget/i), {
      target: { value: 'Above salary band' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reject/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/offer-management/offers/offer-1/approval/reject'),
        { comment: 'Above salary band' },
      );
    });
  });

  it('renders OfferSettingsPage as one page, adds onboarding document, and saves settings', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        id: 'set-1',
        organization_id: 'org-1',
        offer_prefix: 'OFF',
        offer_expiry_days: 7,
        reminder_days_before_expiry: [2],
        default_template_id: null,
        default_signatory_id: null,
        allow_download: true,
        enable_request_changes: true,
        enable_digital_signature: false,
        auto_welcome_email: true,
        approval_chain: [],
        last_sequence: 1,
        sequence_year: 2026,
        required_onboarding_documents: [],
      }),
    );
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ offer_prefix: 'BRL' }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OfferSettingsPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('OFF')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('OFF'), { target: { value: 'BRL' } });

    // All settings are on one page now — no tabs to switch between.
    expect(screen.getByText('Candidate portal')).toBeInTheDocument();
    expect(screen.getByText('Required onboarding documents')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Document/i }));
    fireEvent.change(screen.getByPlaceholderText(/Document Name/i), {
      target: { value: 'PAN Card' },
    });

    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/offer-management/settings'),
        expect.objectContaining({
          offer_prefix: 'BRL',
          required_onboarding_documents: [
            expect.objectContaining({ name: 'PAN Card', is_required: true }),
          ],
        }),
      );
    });
  });

  it('renders OfferAnalyticsPage KPIs and a sent → joined funnel, with clickable counts', async () => {
    const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
    const sent = (id: string, extra: Partial<Offer>): Offer => ({
      ...sampleOffer,
      id,
      offer_status: 'SENT',
      sent_at: daysAgo(10),
      ...extra,
    });
    const offers: Offer[] = [
      { ...sampleOffer, id: 'draft-1', offer_status: 'DRAFT' },
      sent('o-1', {}),
      sent('o-2', { offer_status: 'VIEWED', viewed_at: daysAgo(9) }),
      sent('o-3', { offer_status: 'ACCEPTED', viewed_at: daysAgo(9), accepted_at: daysAgo(8) }),
      sent('o-4', {
        offer_status: 'SYNCED',
        viewed_at: daysAgo(9),
        accepted_at: daysAgo(6),
        synced_at: daysAgo(2),
      }),
    ];
    const joinedOffers = offers.filter((o) => o.offer_status === 'SYNCED');
    vi.mocked(apiClient.get).mockImplementation(async (url: string, config?: unknown) => {
      // Counts come from the server for offers sent in the period…
      if (url.includes('/offer-management/analytics')) {
        return okResponse({
          total: offers.length,
          by_status: {},
          acceptance_rate: 50,
          negotiation_rate: 0,
          avg_acceptance_days: 3,
          weekly_counts: [],
          funnel: { sent: 4, viewed: 3, accepted: 2, joined: 1, awaiting: 2 },
          avg_days_to_accept: 3,
        });
      }
      // …and clicking a stage lists that stage's offers.
      if (url.includes('/offer-management/offers')) {
        const params = (config as { params?: { stage?: string } } | undefined)?.params;
        const data = params?.stage === 'joined' ? joinedOffers : offers;
        return okResponse({ data, meta: { total: data.length } });
      }
      return okResponse([]);
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OfferAnalyticsPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Offer analytics')).toBeInTheDocument();
      expect(screen.getByText('Funnel')).toBeInTheDocument();
    });

    // 4 sent (the draft is excluded): 3 viewed, 2 accepted, 1 joined.
    expect(screen.getByText('Offers sent')).toBeInTheDocument();
    expect(screen.getByText('2 of 4 accepted')).toBeInTheDocument();
    const joinedRow = screen.getByRole('button', { name: /Joined/ });
    expect(joinedRow).toHaveTextContent('25%');
    expect(screen.getByRole('button', { name: /Viewed/ })).toHaveTextContent('75%');

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/analytics'),
      expect.objectContaining({ params: expect.objectContaining({ from: expect.any(String) }) }),
    );

    fireEvent.click(joinedRow);
    await waitFor(() => {
      expect(screen.getByText('Joined (1)')).toBeInTheDocument();
    });
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith(
      expect.stringContaining('/offer-management/offers'),
      expect.objectContaining({ params: expect.objectContaining({ stage: 'joined' }) }),
    );
  });

  it('filters OfferApprovalsPage cards by search input and respects OfferPortalPage settings', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(
      okResponse([
        {
          step: {
            id: 's-1',
            offer_id: 'off-1',
            role_name: 'Hiring Manager',
            approver_id: 'u-1',
            step_order: 1,
            approval_status: 'PENDING',
            comment: null,
            actioned_at: null,
          },
          offer: {
            id: 'off-1',
            offer_number: 'OFF-101',
            position: 'Staff Engineer',
            ctc_annual: 3000000,
            candidate: { first_name: 'Asha', last_name: 'Verma' },
          },
        },
        {
          step: {
            id: 's-2',
            offer_id: 'off-2',
            role_name: 'VP',
            approver_id: 'u-1',
            step_order: 1,
            approval_status: 'PENDING',
            comment: null,
            actioned_at: null,
          },
          offer: {
            id: 'off-2',
            offer_number: 'OFF-202',
            position: 'Product Designer',
            ctc_annual: 1800000,
            candidate: { first_name: 'Dev', last_name: 'Patel' },
          },
        },
      ]),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <OfferApprovalsPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Asha Verma')).toBeInTheDocument();
      expect(screen.getByText('Dev Patel')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Search by offer number or candidate...'), {
      target: { value: 'OFF-101' },
    });

    expect(screen.getByText('Asha Verma')).toBeInTheDocument();
    expect(screen.queryByText('Dev Patel')).not.toBeInTheDocument();

    // The real client's interceptor unwraps axios' `data`; it's mocked here, so resolve the
    // already-unwrapped API envelope.
    mockPublicClient.get.mockResolvedValueOnce({
      success: true,
      data: {
        offer: {
          id: 'off-p1',
          offer_number: 'OFF-101',
          position: 'Staff Engineer',
          offer_status: 'SENT',
          salary_components: [],
        },
        version: { id: 'v-1', pdf_url: 'https://cdn.test/offer.pdf', accepted_pdf_url: null },
        candidate: { first_name: 'Asha', last_name: 'Verma', onboarding_documents: [] },
        policies: [],
        settings: { allow_download: false, enable_request_changes: false },
      },
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/offer/portal/tok-abc']}>
          <Routes>
            <Route path="/offer/portal/:token" element={<OfferPortalPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText('Your offer')).toBeInTheDocument());
    // "Allow download" off: the letter can still be read, just not downloaded.
    expect(screen.getByRole('link', { name: /Open letter/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Download/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Request changes/i })).not.toBeInTheDocument();
    // Neutral header — no product branding in place of the employer's.
    expect(screen.queryByText(/Brello · Offer Management/)).not.toBeInTheDocument();
  });
});
