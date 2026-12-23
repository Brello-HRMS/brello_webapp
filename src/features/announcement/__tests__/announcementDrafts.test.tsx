import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import { CreateAnnouncementModal } from '../components/CreateAnnouncementModal/CreateAnnouncementModal';
import {
  AnnouncementAudienceType,
  AnnouncementPriority,
  AnnouncementPublishType,
  AnnouncementStatus,
} from '../types/announcementTypes';

import type { Announcement } from '../types/announcementTypes';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// The rich editor isn't needed to test saving: a textarea stands in for it.
vi.mock('../../../components/common/MarkdownEditor/MarkdownEditor', () => ({
  MarkdownEditor: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="Description" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const draft: Announcement = {
  id: 'ann-d',
  title: 'Policy update',
  description_html: 'Details',
  priority: AnnouncementPriority.NORMAL,
  status: AnnouncementStatus.DRAFT,
  publish_type: AnnouncementPublishType.INSTANT,
  scheduled_at: null,
  published_at: null,
  archived_at: null,
  send_push: true,
  send_email: true,
  audience: { type: AnnouncementAudienceType.ALL },
  attachments: [],
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

describe('Announcement drafts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockImplementation(async (url: string) =>
      url.includes('/announcements/') ? ({ data: draft } as never) : ({ data: {} } as never),
    );
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'ann-1' } } as never);
    vi.mocked(apiClient.put).mockResolvedValue({ data: { id: 'ann-d' } } as never);
  });

  it('saves a draft with just a title, without confirming or notifying', async () => {
    const onClose = vi.fn();
    render(<CreateAnnouncementModal isOpen onClose={onClose} />, { wrapper });

    fireEvent.change(screen.getByPlaceholderText('Enter announcement title'), {
      target: { value: 'Half written' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/announcements'),
        expect.objectContaining({ title: 'Half written', save_as_draft: true }),
      ),
    );
    expect(screen.queryByText('Publish now?')).not.toBeInTheDocument();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('needs a title to save a draft', async () => {
    render(<CreateAnnouncementModal isOpen onClose={vi.fn()} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Add a title to save a draft')).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('offers Schedule… from the Publish now menu', async () => {
    render(<CreateAnnouncementModal isOpen onClose={vi.fn()} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'More publish options' }));
    fireEvent.click(screen.getByText('Schedule…'));
    expect(await screen.findByRole('button', { name: 'Schedule' })).toBeInTheDocument();
  });

  it('publishing an edited draft confirms, then takes it out of draft', async () => {
    render(<CreateAnnouncementModal isOpen onClose={vi.fn()} editingAnnouncement={draft} />, {
      wrapper,
    });

    await waitFor(() =>
      expect(screen.getByPlaceholderText('Enter announcement title')).toHaveValue('Policy update'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Publish now' }));
    expect(await screen.findByText('Publish now?')).toBeInTheDocument();
    expect(apiClient.put).not.toHaveBeenCalled();
    const buttons = screen.getAllByRole('button', { name: 'Publish now' });
    fireEvent.click(buttons[buttons.length - 1]);

    await waitFor(() =>
      expect(apiClient.put).toHaveBeenCalledWith(
        expect.stringContaining('/announcements/ann-d'),
        expect.objectContaining({ save_as_draft: false }),
      ),
    );
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
