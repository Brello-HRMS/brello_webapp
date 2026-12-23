import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { apiClient } from '../../../lib/axios';
import { ModuleCode } from '../../../enum/modules';
import * as authUtils from '../../../utils/authUtils';
import { useDashboard } from '../hooks/useDashboard';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('useDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authUtils, 'isAdminApp').mockReturnValue(true);
  });

  it('fetches real payroll, pending leave/correction approvals, and today announcements instead of hardcoded placeholders', async () => {
    const todayIso = new Date().toISOString();
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return {
          data: [
            { module_code: ModuleCode.PAYROLL_OVERVIEW, action_code: 'VIEW' },
            { module_code: ModuleCode.LEAVE_REQUESTS, action_code: 'VIEW' },
            { module_code: ModuleCode.ATTENDANCE_DAILY, action_code: 'VIEW' },
            { module_code: ModuleCode.ANNOUNCEMENT, action_code: 'VIEW' },
          ],
        } as never;
      }
      if (url.includes('/payroll/runs')) {
        return { data: [{ id: 'run-1', total_net: 450000 }] } as never;
      }
      if (url.includes('/leave-requests')) {
        return { data: { data: [], pagination: { page: 1, limit: 1, total: 3 } } } as never;
      }
      if (url.includes('/attendance/admin/correction-requests')) {
        return { data: { data: [], total: 2 } } as never;
      }
      if (url.includes('/announcements')) {
        return {
          data: {
            items: [
              { id: 'a-1', title: 'Townhall', published_at: todayIso },
              { id: 'a-2', title: 'Old', published_at: '2020-01-01T00:00:00.000Z' },
            ],
            pagination: { page: 1, limit: 20, total: 2 },
          },
        } as never;
      }
      return { data: {} } as never;
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useDashboard(), { wrapper });

    await waitFor(() => {
      expect(result.current.stats.payrollAmount).toBe('₹4,50,000');
      expect(result.current.approvalItems).toEqual([
        {
          label: 'Leave requests',
          count: 3,
          iconType: 'leave',
          path: '/approvals?tab=leave',
        },
        {
          label: 'Attendance corrections',
          count: 2,
          iconType: 'attendance',
          path: '/approvals?tab=corrections',
        },
      ]);
      expect(result.current.announcementCount).toBe(1);
      expect(result.current.latestAnnouncements.map((a) => a.title)).toEqual(['Townhall', 'Old']);
    });
  });

  it('hides the payroll amount instead of showing ₹0 when the user cannot view payroll', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return { data: [{ module_code: ModuleCode.LEAVE_REQUESTS, action_code: 'VIEW' }] } as never;
      }
      if (url.includes('/leave-requests')) {
        return { data: { data: [], pagination: { page: 1, limit: 1, total: 0 } } } as never;
      }
      return { data: {} } as never;
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDashboard(), { wrapper });
    await waitFor(() => {
      expect(result.current.approvalItems.map((i) => i.label)).toEqual(['Leave requests']);
    });
    expect(result.current.stats.payrollAmount).toBeNull();
    expect(apiClient.get).not.toHaveBeenCalledWith(
      expect.stringContaining('/payroll/runs'),
      expect.anything(),
    );
  });
});
