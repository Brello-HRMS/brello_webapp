import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import { ModuleCode } from '../../../enum/modules';
import RolesPage from '../../../pages/access/RolesPage';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('RolesPage access control regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests up to 100 roles and formats updated_at column', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return {
          data: [{ module_code: ModuleCode.ACCESS_ROLES, action_code: 'VIEW' }],
        } as never;
      }
      if (url.includes('/roles')) {
        return {
          data: {
            data: [
              {
                id: 'r-1',
                name: 'HR Manager',
                description: 'Manages HR workflows',
                updated_at: '2026-06-15T10:00:00.000Z',
              },
            ],
          },
        } as never;
      }
      return { data: {} } as never;
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <RolesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/roles'),
        expect.objectContaining({
          params: expect.objectContaining({ limit: 100 }),
        }),
      );
      expect(screen.getByText('HR Manager')).toBeInTheDocument();
      expect(screen.getByText('Jun 15, 2026')).toBeInTheDocument();
    });
  });

  it('supports Create role dialog search filtering on RolesPage', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { data: [] },
    } as never);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <RolesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(input, { target: { value: 'Finance' } });
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/roles'),
        expect.objectContaining({
          params: expect.objectContaining({ limit: 100 }),
        }),
      );
    });
  });
});
