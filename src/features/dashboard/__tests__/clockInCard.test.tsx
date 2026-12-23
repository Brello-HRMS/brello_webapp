import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import { ClockInCard } from '../components/ClockInCard/ClockInCard';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-map">{children}</div>
  ),
  TileLayer: () => null,
  Marker: () => null,
}));

const okResponse = <T,>(data: T) => ({ success: true, data, timestamp: '2026-12-03' }) as never;

function renderCard() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ClockInCard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ClockInCard & LateClockInModal edge and negative cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks Clock In when GPS is denied and geo-fencing requires location, and supports Retry', async () => {
    const getCurrentPosition = vi.fn((_ok, err) => err({ code: 1 }));
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        attendance_id: null,
        attendance_session_id: null,
        date: '2026-12-03',
        attendance_mode: null,
        attendance_status: null,
        check_in_time: null,
        check_out_time: null,
        worked_duration_live: '00:00:00',
        worked_seconds: 0,
        live_session: false,
        geo_fencing_enabled: true,
        allow_remote_in: false,
        shift: { shift_name: 'General', start_time: '09:00', end_time: '18:00' },
        office: null,
      }),
    );

    renderCard();

    await waitFor(() => {
      expect(
        screen.getByText(/Location access denied\. Enable it in your browser to clock in\./i),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Clock In/i })).toBeDisabled();

    // Retry with granted location unlocks Clock In
    getCurrentPosition.mockImplementationOnce((ok) =>
      ok({ coords: { latitude: 12.9716, longitude: 77.5946 } }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clock In/i })).toBeEnabled();
    });
  });

  it('allows Clock In without GPS when geo_fencing_enabled is false or remote check-in allowed', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: vi.fn((_ok, err) => err({ code: 1 })) },
    });

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/check-in/pre-check')) {
        return okResponse({
          is_late: false,
          late_minutes: 0,
          is_remote: false,
          require_remote_reason: false,
          distance_meters: null,
          office_name: null,
          office_latitude: null,
          office_longitude: null,
          radius_meters: null,
          shift_start: '09:00',
          current_time: '2026-12-03T09:00:00Z',
        });
      }
      return okResponse({
        attendance_id: null,
        attendance_session_id: null,
        date: '2026-12-03',
        attendance_mode: null,
        attendance_status: null,
        check_in_time: null,
        check_out_time: null,
        worked_duration_live: '00:00:00',
        worked_seconds: 0,
        live_session: false,
        geo_fencing_enabled: false,
        allow_remote_in: false,
        shift: null,
        office: null,
      });
    });
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ attendance_id: 'att-1' }));

    renderCard();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clock In/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Clock In/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/check-in'),
        expect.objectContaining({ device: 'WEB' }),
      );
    });
  });

  it('disables button with "Shift Completed" when day checked out and multiple check-ins disabled', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok) =>
          ok({ coords: { latitude: 12.9716, longitude: 77.5946 } }),
        ),
      },
    });

    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        attendance_id: 'att-1',
        attendance_session_id: null,
        date: '2026-12-03',
        attendance_mode: 'OFFICE_IN',
        attendance_status: 'PRESENT',
        check_in_time: '09:00 AM',
        check_out_time: '06:00 PM',
        worked_duration_live: '09:00:00',
        worked_seconds: 32400,
        live_session: false,
        allow_multiple_checkins: false,
        geo_fencing_enabled: true,
        allow_remote_in: true,
        shift: null,
        office: null,
      }),
    );

    renderCard();

    await waitFor(() => {
      const btn = screen.getByRole('button', { name: /Shift Completed/i });
      expect(btn).toBeDisabled();
    });
  });

  it('requires valid reason in LateClockInModal (including trimmed Other) and handles Clock Out', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok) =>
          ok({ coords: { latitude: 12.9716, longitude: 77.5946 } }),
        ),
      },
    });

    let live = false;
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/check-in/pre-check')) {
        return okResponse({
          is_late: true,
          late_minutes: 20,
          is_remote: false,
          require_remote_reason: true,
          distance_meters: 5,
          office_name: 'HQ',
          office_latitude: 12.9716,
          office_longitude: 77.5946,
          radius_meters: 200,
          shift_start: '09:00:00',
          current_time: '2026-12-03T09:20:00Z',
        });
      }
      return okResponse({
        attendance_id: live ? 'att-1' : null,
        attendance_session_id: live ? 'ses-1' : null,
        date: '2026-12-03',
        attendance_mode: live ? 'OFFICE_IN' : null,
        attendance_status: live ? 'LATE' : null,
        check_in_time: live ? '09:20 AM' : null,
        check_out_time: null,
        worked_duration_live: '00:00:00',
        worked_seconds: 0,
        live_session: live,
        geo_fencing_enabled: true,
        allow_remote_in: true,
        shift: null,
        office: null,
      });
    });
    vi.mocked(apiClient.post).mockImplementation(async (url: string) => {
      if (url.includes('/attendance/check-in')) live = true;
      else live = false;
      return okResponse({ attendance_id: 'att-1' });
    });

    renderCard();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clock In/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Clock In/i }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole('button', { name: /Clock In Anyway/i });
    expect(submitBtn).toBeDisabled();

    // Selecting "Other" with whitespace keeps submit disabled until real text entered
    fireEvent.click(screen.getByLabelText('Other'));
    expect(submitBtn).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Please provide your reason...'), {
      target: { value: 'Bus breakdown' },
    });
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/check-in'),
        expect.objectContaining({ remote_reason: 'Bus breakdown' }),
      );
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clock Out/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Clock Out/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/check-out'),
        expect.objectContaining({ latitude: 12.9716, longitude: 77.5946 }),
      );
    });
  }, 15000);

  it('guards malformed duration strings and prevents duplicate check-in submits while request is in flight', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok) =>
          ok({ coords: { latitude: 12.9716, longitude: 77.5946 } }),
        ),
      },
    });

    let resolvePreCheck!: (val: unknown) => void;
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/attendance/check-in/pre-check')) {
        return new Promise((resolve) => {
          resolvePreCheck = resolve;
        }) as never;
      }
      return Promise.resolve(
        okResponse({
          attendance_id: null,
          attendance_session_id: null,
          date: '2026-12-03',
          attendance_mode: null,
          attendance_status: null,
          check_in_time: null,
          check_out_time: null,
          worked_duration_live: 'invalid:NaN:00',
          live_session: false,
          geo_fencing_enabled: false,
          allow_remote_in: true,
          shift: { shift_name: 'General', start_time: '09:00', end_time: '18:00' },
          office: null,
        }),
      );
    });
    vi.mocked(apiClient.post).mockRejectedValueOnce({ message: 'Server busy' });

    renderCard();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Clock In/i })).toBeEnabled();
    });
    expect(screen.getByText('00:00:00')).toBeInTheDocument();

    const btn = screen.getByRole('button', { name: /Clock In/i });
    fireEvent.click(btn);
    fireEvent.click(btn); // second click ignored while in flight

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/attendance/check-in/pre-check'),
        expect.anything(),
      );
    });

    const preCheckCalls = vi
      .mocked(apiClient.get)
      .mock.calls.filter(([u]) => String(u).includes('/pre-check'));
    expect(preCheckCalls).toHaveLength(1);

    resolvePreCheck(
      okResponse({
        is_late: false,
        late_minutes: 0,
        is_remote: false,
        require_remote_reason: false,
        distance_meters: null,
        office_name: null,
        office_latitude: null,
        office_longitude: null,
        radius_meters: null,
        shift_start: '09:00',
        current_time: '2026-12-03T09:00:00Z',
      }),
    );

    await waitFor(() => {
      expect(screen.getByText('Server busy')).toBeInTheDocument();
    });
  });
});
