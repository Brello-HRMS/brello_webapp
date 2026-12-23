import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as documentsApi from '../../../api/documents';
import * as reimbursementApi from '../api/reimbursementApi';
import { ReimbursementStatus } from '../types/reimbursementTypes';
import { addReimbursementSchema, editStatusSchema } from '../validation/reimbursementSchema';
import { AddReimbursementModal } from '../components/AddReimbursementModal/AddReimbursementModal';
import EmployeeReimbursementPage from '../../../pages/reimbursement/EmployeeReimbursementPage';
import ReimbursementPage from '../../../pages/reimbursement/ReimbursementPage';
import { ModuleCode, ActionCode } from '../../../enum/modules';
import { getLocalTodayIso } from '../../../utils/validation';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ReactNode } from 'react';
import type { Reimbursement } from '../types/reimbursementTypes';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../../api/documents', () => ({
  uploadDocumentUrl: vi.fn(),
  uploadDocumentData: vi.fn(),
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

vi.mock('react-toastify', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

const okResponse = <T,>(data: T) => ({ data }) as never;

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleReimbursement: Reimbursement = {
  id: 'reimb-1',
  employee_id: 'emp-1',
  employee: { id: 'emp-1', name: 'Priya Nair', employee_code: 'EMP-007' },
  title: 'Client Lunch',
  expense_description: 'Lunch with client team',
  expense_date: '2026-03-10T00:00:00.000Z',
  amount: 2400,
  currency: 'INR',
  reimb_status: ReimbursementStatus.PENDING,
  rejection_reason: null,
  approved_by: null,
  approved_at: null,
  is_paid: false,
  paid_at: null,
  version: 1,
  created_at: '2026-03-11T00:00:00.000Z',
  updated_at: '2026-03-11T00:00:00.000Z',
  attachments: [
    {
      id: 'att-1',
      reimbursement_id: 'reimb-1',
      document_id: 'doc-1',
      original_name: 'receipt.pdf',
      url: 'https://files.local/receipt.pdf',
      created_at: '2026-03-11T00:00:00.000Z',
    },
  ],
};

describe('Reimbursement Feature API, Validation & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls employee and admin reimbursement API endpoints and unwraps data', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleReimbursement));
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({ items: [sampleReimbursement], pagination: { page: 1, limit: 10, total: 1 } }),
    );
    vi.mocked(apiClient.put).mockResolvedValue(okResponse({ ...sampleReimbursement, version: 2 }));
    vi.mocked(apiClient.patch).mockResolvedValue(
      okResponse({ ...sampleReimbursement, reimb_status: ReimbursementStatus.APPROVED }),
    );
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ success: true }));

    const created = await reimbursementApi.createReimbursement({
      title: 'Client Lunch',
      expense_description: 'Lunch with client team',
      expense_date: '2026-03-10',
      amount: 2400,
      document_ids: ['doc-1'],
    });
    expect(created.id).toBe('reimb-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/reimbursements'),
      expect.objectContaining({ title: 'Client Lunch', amount: 2400 }),
    );

    const myList = await reimbursementApi.getMyReimbursements({ page: 1, limit: 10 });
    expect(myList.items).toHaveLength(1);
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/reimbursements/me'), {
      params: { page: 1, limit: 10 },
    });

    const updated = await reimbursementApi.updateReimbursement('reimb-1', {
      title: 'Updated Lunch',
      version: 1,
    });
    expect(updated.version).toBe(2);
    expect(apiClient.put).toHaveBeenCalledWith(expect.stringContaining('/reimbursements/reimb-1'), {
      title: 'Updated Lunch',
      version: 1,
    });

    const del = await reimbursementApi.deleteReimbursement('reimb-1');
    expect(del.success).toBe(true);
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/reimbursements/reimb-1'),
    );

    const allList = await reimbursementApi.getAllReimbursements({
      status: 'Pending',
      page: 1,
      limit: 20,
    });
    expect(allList.pagination.total).toBe(1);
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/admin/reimbursements'), {
      params: { status: 'Pending', page: 1, limit: 20 },
    });

    await reimbursementApi.updateReimbursementStatus('reimb-1', {
      status: ReimbursementStatus.APPROVED,
    });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/reimbursements/reimb-1/status'),
      { status: ReimbursementStatus.APPROVED },
    );

    await reimbursementApi.markReimbursementPaid('reimb-1');
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/reimbursements/reimb-1/mark-paid'),
    );
  });

  it('validates addReimbursementSchema and editStatusSchema edge cases', () => {
    const futureRes = addReimbursementSchema.safeParse({
      title: 'Flight',
      expense_date: '2099-01-01',
      amount: '1500',
    });
    expect(futureRes.success).toBe(false);

    const zeroAmountRes = addReimbursementSchema.safeParse({
      title: 'Flight',
      expense_date: '2025-01-01',
      amount: '0',
    });
    expect(zeroAmountRes.success).toBe(false);

    const rejectWithoutReason = editStatusSchema.safeParse({
      status: 'Rejected',
      rejection_reason: '   ',
      is_paid: false,
    });
    expect(rejectWithoutReason.success).toBe(false);

    const validApproval = editStatusSchema.safeParse({
      status: 'Approved',
      rejection_reason: '',
      is_paid: true,
    });
    expect(validApproval.success).toBe(true);
  });

  it('renders EmployeeReimbursementPage empty state and deletes pending item via confirmation modal', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(
      okResponse({ items: [], pagination: { page: 1, limit: 10, total: 0 } }),
    );

    const Wrapper = makeWrapper();
    const { unmount } = render(
      <Wrapper>
        <EmployeeReimbursementPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('No reimbursements yet')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add reimbursement/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Submit claim/i })).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        items: [sampleReimbursement],
        pagination: { page: 1, limit: 10, total: 1 },
      }),
    );
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ success: true }));

    const Wrapper2 = makeWrapper();
    render(
      <Wrapper2>
        <EmployeeReimbursementPage />
      </Wrapper2>,
    );

    await waitFor(() => {
      expect(screen.getByText('Client Lunch')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Delete'));
    await waitFor(() => {
      expect(screen.getByText('Delete this claim?')).toBeInTheDocument();
    });

    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);
    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(
        expect.stringContaining('/reimbursements/reimb-1'),
      );
    });
  });

  it('uploads attachment and submits new reimbursement in AddReimbursementModal', async () => {
    vi.mocked(documentsApi.uploadDocumentUrl).mockResolvedValue({
      success: true,
      data: { documentId: 'doc-new-1', uploadUrl: 'https://upload.local' },
      timestamp: '2026-03-10',
    } as never);
    vi.mocked(documentsApi.uploadDocumentData).mockResolvedValue({} as never);
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleReimbursement));

    const onClose = vi.fn();
    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AddReimbursementModal isOpen onClose={onClose} />
      </Wrapper>,
    );

    fireEvent.change(screen.getByPlaceholderText('e.g. Client dinner'), {
      target: { value: 'Travel Cab' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 2500'), {
      target: { value: '850' },
    });
    fireEvent.change(screen.getByPlaceholderText('What was this expense for?'), {
      target: { value: 'Airport cab' },
    });

    // Claim date defaults to today, so no date picking is needed

    // Submit without file first to verify attachment requirement error
    fireEvent.click(screen.getByRole('button', { name: /Submit claim/i }));
    await waitFor(() => {
      expect(screen.getByText('Add at least one receipt.')).toBeInTheDocument();
    });

    // Upload a valid PDF file
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['receipt'], 'cab.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByText('cab.pdf')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit claim/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/reimbursements'),
        expect.objectContaining({
          title: 'Travel Cab',
          amount: 850,
          expense_date: getLocalTodayIso(),
          document_ids: ['doc-new-1'],
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('picking a category suggests a title (without overwriting a typed one) and sends the category', async () => {
    vi.mocked(documentsApi.uploadDocumentUrl).mockResolvedValue({
      success: true,
      data: { documentId: 'doc-cat-1', uploadUrl: 'https://upload.local' },
      timestamp: '2026-03-10',
    } as never);
    vi.mocked(documentsApi.uploadDocumentData).mockResolvedValue({} as never);
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleReimbursement));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AddReimbursementModal isOpen onClose={vi.fn()} />
      </Wrapper>,
    );

    const title = screen.getByPlaceholderText('e.g. Client dinner');
    fireEvent.click(screen.getByRole('radio', { name: 'Travel' }));
    expect(title).toHaveValue('Travel expense');
    // Switching category replaces a suggested title…
    fireEvent.click(screen.getByRole('radio', { name: 'Food' }));
    expect(title).toHaveValue('Meal expense');
    // …but never one the employee typed
    fireEvent.change(title, { target: { value: 'Team lunch' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Accommodation' }));
    expect(title).toHaveValue('Team lunch');

    fireEvent.change(screen.getByPlaceholderText('e.g. 2500'), { target: { value: '1200' } });
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['r'], 'hotel.pdf', { type: 'application/pdf' })] },
    });
    await screen.findByText('hotel.pdf');
    fireEvent.click(screen.getByRole('button', { name: /Submit claim/i }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/reimbursements'),
        expect.objectContaining({ title: 'Team lunch', category: 'ACCOMMODATION' }),
      ),
    );
  });

  it('defaults the admin list to Pending, approves inline and opens the review drawer on row click', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.REIMBURSEMENT, action_code: ActionCode.VIEW },
          { module_code: ModuleCode.REIMBURSEMENT, action_code: ActionCode.EDIT },
        ]);
      }
      return okResponse({
        items: [
          sampleReimbursement,
          {
            ...sampleReimbursement,
            id: 'reimb-2',
            employee: { id: 'emp-2', name: 'Rohan Mehta', employee_code: 'EMP-009' },
            title: 'Flight Ticket',
          },
        ],
        pagination: { page: 1, limit: 10, total: 2 },
      });
    });
    vi.mocked(apiClient.patch).mockResolvedValue(
      okResponse({ ...sampleReimbursement, reimb_status: ReimbursementStatus.APPROVED }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <ReimbursementPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Priya Nair')).toBeInTheDocument();
      expect(screen.getByText('Rohan Mehta')).toBeInTheDocument();
    });
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/admin/reimbursements'), {
      params: expect.objectContaining({ status: ReimbursementStatus.PENDING }),
    });

    // Search is sent to the server (all pages), debounced
    fireEvent.change(screen.getByPlaceholderText('Search by name, employee ID or title'), {
      target: { value: 'Priya' },
    });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/admin/reimbursements'), {
        params: expect.objectContaining({
          status: ReimbursementStatus.PENDING,
          search: 'Priya',
          page: 1,
        }),
      });
    });

    // Inline approve on the row — no drawer needed
    fireEvent.click(screen.getAllByRole('button', { name: /^Approve$/i })[0]);
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-1/status'),
        { status: ReimbursementStatus.APPROVED },
      );
    });
    expect(screen.queryByText('Review reimbursement')).not.toBeInTheDocument();

    // The approval happened immediately; Undo reverts it on the server
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        '"Client Lunch" approved',
        'success',
        expect.objectContaining({ label: 'Undo' }),
      ),
    );
    vi.mocked(apiClient.post).mockResolvedValueOnce(okResponse(sampleReimbursement));
    vi.mocked(showToast)
      .mock.calls.find((c) => c[0] === '"Client Lunch" approved')?.[2]
      ?.onClick();
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-1/revert'),
      ),
    );

    // Row click opens the review drawer with Approve / Reject
    fireEvent.click(screen.getByText('Client Lunch'));
    await waitFor(() => {
      expect(screen.getByText('Review reimbursement')).toBeInTheDocument();
      expect(screen.getByText('receipt.pdf')).toBeInTheDocument();
    });
  });

  it('rejects with a required reason and bulk-approves selected claims', async () => {
    const second = {
      ...sampleReimbursement,
      id: 'reimb-2',
      employee: { id: 'emp-2', name: 'Rohan Mehta', employee_code: 'EMP-009' },
      title: 'Flight Ticket',
      attachments: [],
    };
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.REIMBURSEMENT, action_code: ActionCode.VIEW },
          { module_code: ModuleCode.REIMBURSEMENT, action_code: ActionCode.EDIT },
        ]);
      }
      return okResponse({
        items: [sampleReimbursement, second],
        pagination: { page: 1, limit: 10, total: 2 },
      });
    });
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse(sampleReimbursement));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <ReimbursementPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Rohan Mehta')).toBeInTheDocument();
    });

    // Attachment indicator: one row has a receipt, the other none
    expect(screen.getByText('None')).toBeInTheDocument();

    // Reject needs a reason
    fireEvent.click(screen.getAllByRole('button', { name: /^Reject$/i })[0]);
    await waitFor(() => {
      expect(screen.getByText('Reject claim')).toBeInTheDocument();
    });
    const dialogReject = screen.getAllByRole('button', { name: /^Reject$/i });
    fireEvent.click(dialogReject[dialogReject.length - 1]);
    await waitFor(() => {
      expect(
        screen.getByText('Add a reason so the employee knows what to fix'),
      ).toBeInTheDocument();
    });
    expect(apiClient.patch).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText('e.g. Receipt is missing the GST number'), {
      target: { value: 'Missing bill' },
    });
    fireEvent.click(dialogReject[dialogReject.length - 1]);
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-1/status'),
        { status: ReimbursementStatus.REJECTED, rejection_reason: 'Missing bill' },
      );
    });
    vi.mocked(apiClient.patch).mockClear();

    // Select all, then bulk approve after confirming
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    await waitFor(() => {
      expect(screen.getByText('2 selected')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Approve 2/i }));
    await waitFor(() => {
      expect(screen.getByText('Approve 2 claims?')).toBeInTheDocument();
    });
    const approveButtons = screen.getAllByRole('button', { name: /^Approve$/i });
    fireEvent.click(approveButtons[approveButtons.length - 1]);
    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledTimes(2);
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-2/status'),
        { status: ReimbursementStatus.APPROVED },
      );
    });
  });
});
