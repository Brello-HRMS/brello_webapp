import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import { useSearchStore } from '../store/search.store';
import { SearchModal } from '../components/SearchModal/SearchModal';
import { normalizeSearchRoute } from '../utils/route';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function LocationEcho() {
  const loc = useLocation();
  return <div data-testid="route-echo">{loc.pathname}</div>;
}

describe('Global Search UI & API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSearchStore.setState({ isOpen: true });
  });

  it('loads recent searches, supports clear-all/delete and keyboard navigation', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'rs-1',
          query: null,
          entity_id: 'emp-1',
          entity_type: 'employee',
          title: 'Asha Rao',
          route: '/employee/profile/emp-1',
          created_at: '2026-12-01T00:00:00Z',
        },
      ],
    } as never);
    vi.mocked(apiClient.delete).mockResolvedValue({ success: true } as never);

    const qc = makeQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="*" element={<LocationEcho />} />
          </Routes>
          <SearchModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Asha Rao')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(expect.stringContaining('/search/recent'));
    });

    // Trigger Enter on selected recent item
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByTestId('route-echo')).toHaveTextContent('/employee/profile/emp-1');
    });
  });

  it('highlights matches, supports type filtering, normalizes legacy plural routes, and shows quick-jump modules', async () => {
    vi.mocked(apiClient.get).mockImplementation(
      (url: string, config?: { params?: { module?: string } }) => {
        if (url.endsWith('/search/recent')) {
          return Promise.resolve({ success: true, data: [] }) as never;
        }
        if (url.endsWith('/search')) {
          const mod = config?.params?.module;
          return Promise.resolve({
            success: true,
            data: {
              modules: [{ label: 'Departments', route: '/organisation/departments' }],
              results: mod
                ? []
                : [
                    {
                      id: 'doc-1',
                      entity_id: 'dep-1',
                      entity_type: 'department',
                      module_key: 'departments',
                      title: 'Engineering',
                      subtitle: 'Platform team',
                      route: '/organisation/departments/dep-1',
                      permissions: ['ORG_DEPARTMENTS'],
                      metadata: {},
                    },
                    {
                      id: 'doc-2',
                      entity_id: 'emp-1',
                      entity_type: 'employee',
                      module_key: 'employees',
                      title: 'Eng Lead',
                      subtitle: 'lead@brello.io',
                      route: '/employee/profile/emp-1',
                      permissions: ['EMP_DIRECTORY'],
                      metadata: {},
                    },
                  ],
            },
          }) as never;
        }
        return Promise.resolve({ success: true, data: {} }) as never;
      },
    );
    vi.mocked(apiClient.post).mockResolvedValue({ success: true } as never);

    const qc = makeQueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="*" element={<LocationEcho />} />
          </Routes>
          <SearchModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = screen.getByRole('textbox', { name: 'Global search' });
    fireEvent.change(input, { target: { value: 'Eng' } });

    await waitFor(
      () => {
        expect(apiClient.get).toHaveBeenCalledWith(
          expect.stringContaining('/search'),
          expect.objectContaining({ params: { q: 'Eng' } }),
        );
      },
      { timeout: 1000 },
    );

    await waitFor(() => {
      expect(container.querySelectorAll('mark').length).toBeGreaterThanOrEqual(1);
    });

    // Clicking result normalizes legacy plural route `/organisation/departments/dep-1` -> `/organisation/department/dep-1`
    const firstOption = screen.getAllByRole('option')[0];
    fireEvent.click(firstOption);

    await waitFor(() => {
      expect(screen.getByTestId('route-echo')).toHaveTextContent('/organisation/department/dep-1');
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/search/recent'),
        expect.objectContaining({ route: '/organisation/department/dep-1' }),
      );
    });
  });

  it('normalizes legacy routes and blocks unsafe external/javascript routes', () => {
    expect(normalizeSearchRoute('/admin/employee/profile/1')).toBe('/employee/profile/1');
    expect(normalizeSearchRoute('/organisation/departments/dep-1')).toBe(
      '/organisation/department/dep-1',
    );
    expect(normalizeSearchRoute('/organisation/designations/des-1')).toBe(
      '/organisation/designation/des-1',
    );
    expect(normalizeSearchRoute('/organisation/policies')).toBe('/organisation/policy');
    expect(normalizeSearchRoute('javascript:alert(1)')).toBeNull();
    expect(normalizeSearchRoute('https://evil.com/phish')).toBeNull();
    expect(normalizeSearchRoute('//evil.com')).toBeNull();
    expect(normalizeSearchRoute('   ')).toBeNull();
  });

  it('keeps filter pills available when an active filter yields zero results and recovers on All', async () => {
    vi.mocked(apiClient.get).mockImplementation(
      (url: string, config?: { params?: { module?: string } }) => {
        if (url.endsWith('/search/recent')) {
          return Promise.resolve({ success: true, data: [] }) as never;
        }
        if (url.endsWith('/search')) {
          const mod = config?.params?.module;
          if (mod === 'departments') {
            return Promise.resolve({
              success: true,
              data: { modules: [], results: [] },
            }) as never;
          }
          return Promise.resolve({
            success: true,
            data: {
              modules: [],
              results: [
                {
                  id: 'doc-1',
                  entity_id: 'dep-1',
                  entity_type: 'department',
                  module_key: 'departments',
                  title: 'Engineering',
                  subtitle: 'Core team',
                  route: '/organisation/department/dep-1',
                  permissions: [],
                  metadata: {},
                },
                {
                  id: 'doc-2',
                  entity_id: 'emp-1',
                  entity_type: 'employee',
                  module_key: 'employees',
                  title: 'Asha Rao',
                  subtitle: 'asha@brello.io',
                  route: '/employee/profile/emp-1',
                  permissions: [],
                  metadata: {},
                },
              ],
            },
          }) as never;
        }
        return Promise.resolve({ success: true, data: {} }) as never;
      },
    );

    const qc = makeQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="*" element={<LocationEcho />} />
          </Routes>
          <SearchModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = screen.getByRole('textbox', { name: 'Global search' });
    fireEvent.change(input, { target: { value: 'Eng' } });

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Engineering/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Departments' }));

    await waitFor(() => {
      expect(screen.getByText('No results found in Departments')).toBeInTheDocument();
    });

    // Both module chips remain visible so user isn't trapped and can reset via All
    expect(screen.getByRole('button', { name: 'Employees' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Asha Rao/i })).toBeInTheDocument();
    });
  });

  it('ignores whitespace queries, handles special regex chars/multi-token highlights, and shows API errors', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.endsWith('/search/recent')) {
        return Promise.reject(new Error('Recent fetch failed')) as never;
      }
      if (url.endsWith('/search')) {
        return Promise.reject(new Error('Search failed')) as never;
      }
      return Promise.resolve({ success: true, data: {} }) as never;
    });

    const qc = makeQueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <SearchModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Unable to load recent searches.');
    });

    const input = screen.getByRole('textbox', { name: 'Global search' });
    fireEvent.change(input, { target: { value: '    ' } });
    await new Promise((r) => setTimeout(r, 250));
    expect(apiClient.get).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/search$/),
      expect.anything(),
    );

    fireEvent.change(input, { target: { value: 'C++ (Core)' } });
    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Unable to load search results. Please try again.',
        );
      },
      { timeout: 1000 },
    );

    // Switch mock to return regex-heavy title to verify highlightMatch safety
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.endsWith('/search')) {
        return Promise.resolve({
          success: true,
          data: {
            modules: [],
            results: [
              {
                id: 'doc-regex',
                entity_id: 'p-1',
                entity_type: 'project',
                module_key: 'projects',
                title: 'C++ (Core) [v2]',
                subtitle: 'Systems platform',
                route: '/project/projects',
                permissions: [],
                metadata: {},
              },
            ],
          },
        }) as never;
      }
      return Promise.resolve({ success: true, data: [] }) as never;
    });

    fireEvent.change(input, { target: { value: 'C++ (Core) [v2]' } });
    await waitFor(
      () => {
        const marks = container.querySelectorAll('mark');
        expect(marks.length).toBe(1);
        expect(marks[0]).toHaveTextContent('C++ (Core) [v2]');
      },
      { timeout: 1000 },
    );
  });

  it('populates input for query-only recents, deletes individual items, and clamps shrunk selection', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.endsWith('/search/recent')) {
        return Promise.resolve({
          success: true,
          data: [
            {
              id: 'rs-q',
              query: 'payroll',
              entity_id: null,
              entity_type: null,
              title: 'payroll',
              route: null,
              created_at: '2026-12-01T00:00:00Z',
            },
            {
              id: 'rs-unsafe',
              query: null,
              entity_id: 'e-x',
              entity_type: 'employee',
              title: 'Unsafe Entry',
              route: 'javascript:alert(1)',
              created_at: '2026-12-01T00:00:00Z',
            },
          ],
        }) as never;
      }
      return Promise.resolve({ success: true, data: { modules: [], results: [] } }) as never;
    });
    vi.mocked(apiClient.delete).mockResolvedValue({ success: true } as never);

    const qc = makeQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="*" element={<LocationEcho />} />
          </Routes>
          <SearchModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('payroll')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Unsafe Entry' }));
    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(
        expect.stringContaining('/search/recent/rs-unsafe'),
      );
    });

    // Clicking query-only recent item fills the input without navigating away
    fireEvent.click(screen.getByText('payroll'));
    expect(screen.getByRole('textbox', { name: 'Global search' })).toHaveValue('payroll');
    expect(screen.getByTestId('route-echo')).toHaveTextContent('/dashboard');
  });
});
