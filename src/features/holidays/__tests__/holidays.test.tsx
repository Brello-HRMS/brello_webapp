import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import HolidaysPage from '../../../pages/holidays/HolidaysPage';
import EmployeeHolidaysPage from '../../../pages/holidays/EmployeeHolidaysPage';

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

    fireEvent.click(screen.getByRole('button', { name: /Calendar actions/i }));
    fireEvent.click(screen.getByRole('button', { name: /Edit name or year/i }));

    await waitFor(() => {
      expect(screen.getByText('Edit calendar')).toBeTruthy();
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

  it('shows "Set as active" on inactive calendars and calls the activate endpoint', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'cal-2',
          name: 'Holidays 2027',
          year: 2027,
          status: 'PENDING',
          is_active: false,
          holiday_count: 3,
          created_at: '2026-01-01',
          updated_at: '2026-01-01',
        },
      ],
      timestamp: '2026-01-01',
    } as never);
    vi.mocked(apiClient.post).mockResolvedValue({ success: true } as never);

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
      expect(screen.getByText('Inactive')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Set as active/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/holidays/calendars/cal-2/activate'),
      );
    });
  });

  it('suggests a name and copies the previous year when adding a calendar', async () => {
    const year = new Date().getFullYear();
    vi.mocked(apiClient.get).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'cal-prev',
          name: `Holidays ${year - 1}`,
          year: year - 1,
          status: 'ACTIVE',
          is_active: true,
          holiday_count: 12,
          created_at: '2026-01-01',
          updated_at: '2026-01-01',
        },
      ],
      timestamp: '2026-01-01',
    } as never);
    vi.mocked(apiClient.post).mockResolvedValue({ success: true, data: {} } as never);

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
      expect(screen.getByRole('button', { name: /Add calendar/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Add calendar/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue(`Holidays ${year}`)).toBeInTheDocument();
      expect(screen.getByText(`Copy holidays from ${year - 1}`)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Create calendar/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/holidays/calendars'), {
        name: `Holidays ${year}`,
        year,
        clone_from_calendar_id: 'cal-prev',
      });
    });
  });

  it('renders EmployeeHolidaysPage schedule and filters by type', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      success: true,
      data: {
        upcoming: [
          {
            id: 'h-1',
            name: 'Independence Day',
            date: '2026-08-15',
            day: 'Saturday',
            type: 'NATIONAL',
          },
        ],
        all: [
          {
            id: 'h-1',
            name: 'Independence Day',
            date: '2026-08-15',
            day: 'Saturday',
            type: 'NATIONAL',
          },
          {
            id: 'h-2',
            name: 'Foundation Day',
            date: '2026-10-02',
            day: 'Friday',
            type: 'OPTIONAL',
          },
        ],
      },
      timestamp: '2026-01-01',
    } as never);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <EmployeeHolidaysPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Independence Day').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Foundation Day')).toBeInTheDocument();
    });

    expect(screen.queryByLabelText(/Search holidays/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Filter by type/i), {
      target: { value: 'OPTIONAL' },
    });

    const tableRows = screen.getAllByRole('row');
    expect(tableRows).toHaveLength(2);
    expect(screen.getByText('Foundation Day')).toBeInTheDocument();
  });
});
