import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as letterCategoryApi from '../api/letterCategory';
import * as letterTemplateApi from '../api/letterTemplate';
import * as issuedLetterApi from '../api/issuedLetter';
import * as signatoryApi from '../api/signatory';
import * as letterSettingsApi from '../api/letterSettings';
import { CategoryFormModal } from '../components/CategoryFormModal/CategoryFormModal';
import { IssuedLetterStatusBadge } from '../components/IssuedLetterStatusBadge/IssuedLetterStatusBadge';
import { MyLetterCard } from '../components/MyLetterCard/MyLetterCard';
import CategoriesPage from '../../../pages/letter-management/CategoriesPage';
import MyLettersPage from '../../../pages/employee-letters/MyLettersPage';
import LetterSettingsPage from '../../../pages/letter-management/LetterSettingsPage';
import { ModuleCode, ActionCode } from '../../../enum/modules';

import type { ReactNode } from 'react';
import type { IssuedLetter, LetterCategory, Signatory } from '../types/letterTypes';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const okResponse = <T,>(data: T) => ({ success: true, data, timestamp: '2026-03-01' }) as never;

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

const sampleCategory: LetterCategory = {
  id: 'cat-1',
  organization_id: 'org-1',
  name: 'Offer Letters',
  description: 'Employment offers',
  status: 'ACTIVE',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

const sampleSignatory: Signatory = {
  id: 'sig-1',
  organization_id: 'org-1',
  name: 'Neha Verma',
  designation: 'VP People',
  signature_document_id: 'doc-sig-1',
  is_default: true,
  status: 'ACTIVE',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

const sampleIssuedLetter: IssuedLetter = {
  id: 'let-1',
  organization_id: 'org-1',
  employee_id: 'emp-1',
  template_id: 'tpl-1',
  template_version: 1,
  category_id: 'cat-1',
  letter_number: 'HR-2026-001',
  title: 'Promotion Letter',
  generated_by: 'admin-1',
  generated_at: '2026-03-05T00:00:00Z',
  archived_at: null,
  delivery_status: 'ISSUED',
  viewed_at: null,
  acknowledged_at: null,
};

describe('Letter Management Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls category, template, issued letter, signatory, and settings API endpoints', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse([]));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ ok: true }));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ ok: true }));
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ ok: true }));

    // Categories
    await letterCategoryApi.getLetterCategories('Offer');
    await letterCategoryApi.createLetterCategory({ name: 'Bonuses', description: 'Bonus letters' });
    await letterCategoryApi.updateLetterCategory('cat-1', { name: 'Updated' });
    await letterCategoryApi.archiveLetterCategory('cat-1');
    await letterCategoryApi.unarchiveLetterCategory('cat-1');
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/letter-management/categories'),
      { params: { search: 'Offer' } },
    );

    // Templates
    await letterTemplateApi.getLetterTemplates({ category_id: 'cat-1', status: 'PUBLISHED' });
    await letterTemplateApi.getLetterTemplate('tpl-1');
    await letterTemplateApi.createLetterTemplate({ category_id: 'cat-1', name: 'Appraisal' });
    await letterTemplateApi.updateLetterTemplate('tpl-1', { name: 'Appraisal v2' });
    await letterTemplateApi.publishLetterTemplate('tpl-1');
    await letterTemplateApi.duplicateLetterTemplate('tpl-1');
    await letterTemplateApi.previewLetterTemplate('tpl-1');
    await letterTemplateApi.archiveLetterTemplate('tpl-1');
    await letterTemplateApi.unarchiveLetterTemplate('tpl-1');
    await letterTemplateApi.getVariableRegistry();
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/letter-management/templates/tpl-1/publish'),
    );

    // Issued Letters
    await issuedLetterApi.searchEmployees();
    await issuedLetterApi.resolveIssuedLetter({ employee_id: 'emp-1', template_id: 'tpl-1' });
    await issuedLetterApi.getIssuedLetters({ letter_number: 'HR-2026' });
    await issuedLetterApi.generateIssuedLetter(
      { employee_id: 'emp-1', template_id: 'tpl-1', manual_values: { bonus: '10000' } },
      'idem-123',
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/letter-management/issued-letters'),
      { employee_id: 'emp-1', template_id: 'tpl-1', manual_values: { bonus: '10000' } },
      { headers: { 'Idempotency-Key': 'idem-123' } },
    );
    await issuedLetterApi.getIssuedLetterDownloadUrl('let-1');
    await issuedLetterApi.getMyLetters();
    await issuedLetterApi.getMyLetterDownloadUrl('let-1');
    await issuedLetterApi.acknowledgeMyLetter('let-1');

    // Signatories
    await signatoryApi.getSignatories('Neha');
    const sigFile = new File(['png'], 'sig.png', { type: 'image/png' });
    await signatoryApi.createSignatory({
      name: 'Neha Verma',
      designation: 'VP People',
      is_default: true,
      file: sigFile,
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/letter-management/signatories'),
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    await signatoryApi.updateSignatory('sig-1', { designation: 'CHRO' });
    await signatoryApi.setDefaultSignatory('sig-1');
    await signatoryApi.archiveSignatory('sig-1');
    await signatoryApi.unarchiveSignatory('sig-1');

    // Settings
    await letterSettingsApi.getLetterSettings();
    await letterSettingsApi.updateLetterSettings({
      letter_prefix: 'BRL',
      date_format: 'DD/MM/YYYY',
    });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/letter-management/settings'),
      { letter_prefix: 'BRL', date_format: 'DD/MM/YYYY' },
    );
  });

  it('renders IssuedLetterStatusBadge and MyLetterCard with the title as headline', () => {
    const onDownload = vi.fn();
    const onPreview = vi.fn();

    const { rerender } = render(
      <MyLetterCard letter={sampleIssuedLetter} onDownload={onDownload} onPreview={onPreview} />,
    );

    expect(screen.getByRole('heading', { name: 'Promotion Letter' })).toBeInTheDocument();
    expect(screen.getByText(/HR-2026-001/)).toBeInTheDocument();
    expect(screen.getByText('Issued')).toBeInTheDocument();

    // Acknowledging happens inside the preview, so the card's call to action opens it.
    fireEvent.click(screen.getByRole('button', { name: 'Read and acknowledge' }));
    fireEvent.click(screen.getByTitle('View'));
    fireEvent.click(screen.getByTitle('Download'));
    expect(onPreview).toHaveBeenCalledTimes(2);
    expect(onDownload).toHaveBeenCalledTimes(1);

    rerender(
      <MyLetterCard
        letter={{ ...sampleIssuedLetter, delivery_status: 'ACKNOWLEDGED' }}
        onDownload={onDownload}
        onPreview={onPreview}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Read and acknowledge' })).not.toBeInTheDocument();
    expect(screen.getByText('Acknowledged')).toBeInTheDocument();

    render(<IssuedLetterStatusBadge status="VIEWED" />);
    expect(screen.getByText('Viewed')).toBeInTheDocument();
  });

  it('validates and submits CategoryFormModal in create and edit modes', async () => {
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleCategory));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse(sampleCategory));
    const onClose = vi.fn();

    const Wrapper = makeWrapper();
    const { rerender } = render(
      <Wrapper>
        <CategoryFormModal isOpen onClose={onClose} category={null} />
      </Wrapper>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Create category/i }));
    await waitFor(() => {
      expect(screen.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('e.g., Offer Letters'), {
      target: { value: 'Experience Letters' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create category/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/letter-management/categories'),
        { name: 'Experience Letters', description: undefined },
      );
      expect(onClose).toHaveBeenCalled();
    });

    rerender(
      <Wrapper>
        <CategoryFormModal isOpen onClose={onClose} category={sampleCategory} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Offer Letters')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByDisplayValue('Offer Letters'), {
      target: { value: 'Updated Offers' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/letter-management/categories/cat-1'),
        expect.objectContaining({ name: 'Updated Offers' }),
      );
    });
  });

  it('renders CategoriesPage and archives an active category via WarningModal', async () => {
    const setHeaderActions = vi.fn();
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.LETTER_TEMPLATES, action_code: ActionCode.CREATE },
          { module_code: ModuleCode.LETTER_TEMPLATES, action_code: ActionCode.EDIT },
          { module_code: ModuleCode.LETTER_TEMPLATES, action_code: ActionCode.DELETE },
        ]);
      }
      return okResponse([sampleCategory]);
    });
    vi.mocked(apiClient.delete).mockResolvedValue(
      okResponse({ ...sampleCategory, status: 'ARCHIVED' }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <CategoriesPage setHeaderActions={setHeaderActions} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Offer Letters')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Archive'));
    await waitFor(() => {
      expect(screen.getByText('Archive Category')).toBeInTheDocument();
    });

    const archiveButtons = screen.getAllByRole('button', { name: /^Archive$/i });
    fireEvent.click(archiveButtons[archiveButtons.length - 1]);
    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(
        expect.stringContaining('/letter-management/categories/cat-1'),
      );
    });
  });

  it('renders MyLettersPage, downloads, and acknowledges from inside the preview', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/letter-management/me')) {
        return okResponse([sampleIssuedLetter]);
      }
      if (url.endsWith('/letter-management/me/let-1/download')) {
        return okResponse({ url: 'https://s3.local/letter.pdf' });
      }
      return okResponse([]);
    });
    vi.mocked(apiClient.post).mockResolvedValue(
      okResponse({ ...sampleIssuedLetter, delivery_status: 'ACKNOWLEDGED' }),
    );

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <MyLettersPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('My letters')).toBeInTheDocument();
      expect(screen.getByText(/Needs your acknowledgement/)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Promotion Letter' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('Download'));
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith('https://s3.local/letter.pdf', '_blank');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Read and acknowledge' }));
    const acknowledge = await screen.findByRole('button', { name: 'Acknowledge' });
    fireEvent.click(acknowledge);
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/letter-management/me/let-1/acknowledge'),
      );
    });
    openSpy.mockRestore();
  });

  it('renders LetterSettingsPage, populates fields, and submits updated settings', async () => {
    const setHeaderActions = vi.fn();
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.LETTER_TEMPLATES, action_code: ActionCode.EDIT },
        ]);
      }
      if (url.includes('/letter-management/settings')) {
        return okResponse({
          organization_id: 'org-1',
          letter_prefix: 'HR',
          current_year: 2026,
          last_sequence: 12,
          default_signatory_id: 'sig-1',
          date_format: 'DD MMM YYYY',
        });
      }
      if (url.includes('/letter-management/signatories')) {
        return okResponse([sampleSignatory]);
      }
      return okResponse([]);
    });
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ letter_prefix: 'PEOPLE' }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <LetterSettingsPage setHeaderActions={setHeaderActions} />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('HR')).toBeInTheDocument();
      // Date format is a dropdown of supported formats, with a live example.
      expect(screen.getAllByText('DD MMM YYYY').length).toBeGreaterThan(0);
      expect(screen.getByText(/^Example: \d{2} \w{3} \d{4}$/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('e.g., HR'), { target: { value: 'PEOPLE' } });

    const form = document.getElementById('letter-settings-form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/letter-management/settings'),
        expect.objectContaining({
          letter_prefix: 'PEOPLE',
          date_format: 'DD MMM YYYY',
          default_signatory_id: 'sig-1',
        }),
      );
    });
  });
});
