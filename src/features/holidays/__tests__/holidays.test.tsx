import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import HolidaysPage from '../../../pages/holidays/HolidaysPage';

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

describe('HolidaysPage Calendar Edit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens Edit Calendar modal from card action and submits PATCH request', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'cal-1',
          name: 'India 2026',
          year: 2026,
          status: 'ACTIVE',
          is_active: true,
          holiday_count: 10,
          created_at: '2026-01-01',
          updated_at: '2026-01-01',
        },
      ],
      timestamp: '2026-01-01',
    } as never);

    vi.mocked(apiClient.patch).mockResolvedValue({
      success: true,
      data: { id: 'cal-1', name: 'India Updated 2026', year: 2026 },
      timestamp: '2026-01-01',
    } as never);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <HolidaysPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('India 2026')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit Calendar/i }));

    await waitFor(() => {
      expect(screen.getByText('Edit Calendar')).toBeTruthy();
    });

    const nameInput = screen.getByDisplayValue('India 2026');
    fireEvent.change(nameInput, { target: { value: 'India Updated 2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/holidays/calendars/cal-1'),
        { name: 'India Updated 2026', year: 2026 },
      );
    });
  });
});
