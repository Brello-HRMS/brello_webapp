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

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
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
      expect(screen.getByText('No Reimbursements Added Yet')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add reimbursement/i }));
    await waitFor(() => {
      expect(screen.getByText('Add Reimbursement')).toBeInTheDocument();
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
      expect(screen.getByText('Delete Reimbursement?')).toBeInTheDocument();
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

    fireEvent.change(screen.getByPlaceholderText('e.g. Client Dinner'), {
      target: { value: 'Travel Cab' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 2500'), {
      target: { value: '850' },
    });
    fireEvent.change(screen.getByPlaceholderText('Provide your description'), {
      target: { value: 'Airport cab' },
    });

    // Select a date via DatePicker (click trigger -> click day 1 of current month)
    fireEvent.click(screen.getByRole('button', { name: /Select date/i }));
    const dayOnes = screen.getAllByText('1');
    fireEvent.click(dayOnes[0]);

    // Submit without file first to verify attachment requirement error
    fireEvent.click(screen.getByRole('button', { name: /Submit Reimbursement/i }));
    await waitFor(() => {
      expect(screen.getByText('At least one attachment is required.')).toBeInTheDocument();
    });

    // Upload a valid PDF file
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['receipt'], 'cab.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    await waitFor(() => {
      expect(screen.getByText('cab.pdf')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Reimbursement/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/reimbursements'),
        expect.objectContaining({
          title: 'Travel Cab',
          amount: 850,
          document_ids: ['doc-new-1'],
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders admin ReimbursementPage, filters by search, and approves & marks paid via EditReimbursementDrawer', async () => {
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
      okResponse({
        ...sampleReimbursement,
        reimb_status: ReimbursementStatus.APPROVED,
        is_paid: true,
      }),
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

    const searchInput = screen.getByPlaceholderText('Search employee name or ID...');
    fireEvent.change(searchInput, { target: { value: 'Priya' } });

    await waitFor(() => {
      expect(screen.getByText('Priya Nair')).toBeInTheDocument();
      expect(screen.queryByText('Rohan Mehta')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Edit reimbursement'));
    await waitFor(() => {
      expect(screen.getByText('Edit Reimbursement Request')).toBeInTheDocument();
    });

    // Open Request Status select and choose Approved
    fireEvent.click(screen.getByRole('button', { name: /Pending/i }));
    await waitFor(() => {
      expect(screen.getByText('Approved')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Approved'));

    // Toggle Mark as Paid
    fireEvent.click(screen.getByTitle('Toggle paid'));

    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-1/status'),
        expect.objectContaining({ status: ReimbursementStatus.APPROVED }),
      );
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/reimbursements/reimb-1/mark-paid'),
      );
    });
  });
});
