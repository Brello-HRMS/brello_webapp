import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import FeedbackPage from '../../../pages/feedback/FeedbackPage';
import { apiClient } from '../../../lib/axios';
import { describeBrowser } from '../utils/describeBrowser';

vi.mock('../../../lib/axios', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderPage = (url: string) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/support" element={<FeedbackPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

// The form resets itself just after it opens; let that happen before typing.
const formReady = () => new Promise((r) => setTimeout(r, 20));

describe('Help & support', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 20, total: 0 } },
    } as never);
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 't-1' } } as never);
  });

  it('shows one list with type tabs and a single "New request" button', async () => {
    renderPage('/support');

    expect(screen.getByRole('heading', { name: 'Help & support' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /New request/i })).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'All requests' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Problems' }));
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({ params: expect.objectContaining({ type: 'ISSUE_REPORT' }) }),
      );
    });
  });

  it('opens the form from "Report a problem" and attaches the page and browser', async () => {
    renderPage('/support?type=ISSUE_REPORT&new=1&from=%2Fleave%2Fme');

    expect(await screen.findByRole('radio', { name: /Report a problem/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByText(/\/leave\/me ·/)).toBeInTheDocument();
    await formReady();

    fireEvent.change(screen.getByPlaceholderText(/Payslip download does nothing/i), {
      target: { value: 'Apply button does nothing' },
    });
    fireEvent.change(screen.getByPlaceholderText(/What did you do/i), {
      target: { value: 'Clicked apply, nothing happened' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'ISSUE_REPORT',
          category: 'BUG',
          title: 'Apply button does nothing',
          affected_module: 'leave',
          ticket_description: `Clicked apply, nothing happened\n\n---\nPage: /leave/me\nBrowser: ${describeBrowser()}`,
        }),
      );
    });
  });

  it('switches categories when the person picks "Share an idea"', async () => {
    renderPage('/support?new=1');

    const ideaOption = await screen.findByRole('radio', { name: /Share an idea/i });
    await formReady();
    fireEvent.click(ideaOption);
    fireEvent.change(screen.getByPlaceholderText(/export leave history/i), {
      target: { value: 'Dark mode' },
    });
    fireEvent.change(screen.getByPlaceholderText(/What would you like/i), {
      target: { value: 'Please add dark mode' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /Include my browser details/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          type: 'FEEDBACK',
          category: 'FEATURE_REQUEST',
          ticket_description: 'Please add dark mode',
        }),
      );
    });
  });
});

describe('describeBrowser', () => {
  it('names common browsers and systems', () => {
    expect(
      describeBrowser(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome 131 on macOS');
    expect(
      describeBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
      ),
    ).toBe('Firefox 133 on Windows');
  });
});
