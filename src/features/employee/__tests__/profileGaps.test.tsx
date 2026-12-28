import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as employeeApi from '../api/employee';
import { EmergencyContactsSection } from '../components/ProfileSections/EmergencyContactsSection';
import { useMapEmployee } from '../hooks/useMapEmployee';
import { PersonDetailPanel } from '../../company-structure/components/PersonDetailPanel/PersonDetailPanel';
import EmployeeDirectoryPage from '../../../pages/Employee/Directory/EmployeeDirectoryPage';

import type { HierarchyNode } from '../../company-structure/types/hierarchyType';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const ok = <T,>(data: T) => data as never;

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

describe('Employee profile gaps (server-backed)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue(ok({ success: true, data: [] }));
    vi.mocked(apiClient.patch).mockResolvedValue(ok({ success: true }));
    vi.mocked(apiClient.delete).mockResolvedValue(ok({ success: true }));
  });

  it('calls the new endpoints', async () => {
    await employeeApi.updateMyEmergencyContact('ec-1', { phone: '+919876543210' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/employees/me/emergency-contact/ec-1'),
      { phone: '+919876543210' },
    );
    await employeeApi.deleteMyEmergencyContact('ec-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/employees/me/emergency-contact/ec-1'),
    );
    await employeeApi.deleteEmployeeDocument('emp-1', 'doc-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/documents/doc-1'),
    );
    await employeeApi.deleteEmployeeAsset('emp-1', 'as-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/assets/as-1'),
    );
  });

  it('edits and removes emergency contacts (remove asks first)', async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(
      <EmergencyContactsSection
        contacts={[{ id: 'ec-1', name: 'Ravi', relation: 'FATHER', phone: '+919876543210' }]}
        canEdit
        onAdd={vi.fn()}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit Ravi' }));
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+91 99999 88888' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith('ec-1', {
        name: 'Ravi',
        relation: 'FATHER',
        phone: '+919999988888',
        email: undefined,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove Ravi' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('ec-1'));
  });

  it('moves people between departments in one call (no remove-then-add)', async () => {
    const { result } = renderHook(() => useMapEmployee(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        userIds: ['u-new', 'u-moving'],
        moveUserIds: ['u-moving'],
        departmentId: 'dept-1',
      });
    });

    const calls = vi.mocked(apiClient.patch).mock.calls;
    expect(calls.some(([url]) => String(url).includes('/users/unmap'))).toBe(false);
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/users/map'), {
      userId: 'u-moving',
      departmentId: 'dept-1',
      designationId: undefined,
      overwrite: true,
    });
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/users/map'), {
      userId: 'u-new',
      departmentId: 'dept-1',
      designationId: undefined,
      overwrite: undefined,
    });
  });

  it('"No manager" in the org chart removes the reporting manager', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) =>
      url.includes('/menu/permissions')
        ? ok({ data: [{ module_code: 'ACCESS_USERS', action_code: 'VIEW' }] })
        : ok({ success: true, data: [{ id: 'mgr-1', name: 'Meera Manager' }] }),
    );
    const node: HierarchyNode = {
      id: 'emp-1',
      firstName: 'Asha',
      middleName: null,
      lastName: 'Rao',
      fullName: 'Asha Rao',
      email: 'asha@acme.io',
      phone: null,
      status: 'ACTIVE',
      designation: null,
      department: null,
      avatar: null,
      reportsToId: 'mgr-1',
      directReportsCount: 0,
      totalReportsCount: 0,
      children: [],
    };

    render(
      <PersonDetailPanel
        node={node}
        managers={[]}
        onClose={vi.fn()}
        onSelect={vi.fn()}
        canChangeManager
      />,
      { wrapper },
    );

    fireEvent.click(screen.getByRole('button', { name: /Change manager/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Meera Manager/i }));
    fireEvent.click(screen.getByText('No manager'));
    expect(screen.queryByText(/isn't supported/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/employees/emp-1/employment'),
        { reportsTo: null },
      ),
    );
  });
  it('filters the directory by work location', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/departments') || url.includes('/designations')) {
        return ok({ success: true, data: { data: [], meta: { total: 0 } } });
      }
      if (url.includes('/menu/permissions'))
        return ok({
          data: [{ module_code: 'ACCESS_USERS', action_code: 'VIEW' }],
        });
      return ok({
        success: true,
        data: {
          data: [
            {
              id: 'emp-1',
              firstName: 'Asha',
              lastName: 'Rao',
              email: 'asha@acme.io',
              status: 'ACTIVE',
              workLocation: 'REMOTE',
              avatar: null,
              memberAvatars: [],
            },
          ],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
        },
      });
    });

    render(<EmployeeDirectoryPage />, { wrapper });

    fireEvent.click(await screen.findByRole('button', { name: /All locations/i }));
    fireEvent.click(screen.getByText('Remote'));

    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringMatching(/\/employees$/),
        expect.objectContaining({ params: expect.objectContaining({ workLocation: 'REMOTE' }) }),
      ),
    );
  });
});
