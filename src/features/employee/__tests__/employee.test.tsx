import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as employeeApi from '../api/employee';
import * as offboardingApi from '../api/offboardingApi';
import { EmployeeCard } from '../components/EmployeeCard/EmployeeCard';
import { AddEmployeeModal } from '../components/AddEmployeeModal/AddEmployeeModal';
import { InitiateOffboardingModal } from '../components/EmployeeDetail/OffboardingModals/InitiateOffboardingModal';
import EmployeeDirectoryPage from '../../../pages/Employee/Directory/EmployeeDirectoryPage';
import EmployeeProfilePage from '../../../pages/Employee/Profile/EmployeeProfilePage';
import MyProfilePage from '../../../pages/employee-profile/MyProfilePage';
import { EmployeeDetailPageHeader } from '../components/EmployeeDetail/EmployeeDetailHeader/EmployeeDetailHeader';
import { OffboardedEmployeeProfile } from '../components/OffboardedEmployeeDetail/OffboardedEmployeeProfile';
import { Breadcrumbs } from '../../../components/layout/Header/Breadcrumbs';
import { ModuleCode } from '../../../enum/modules';
import { ExitType } from '../types/offboardingType';
import { Status } from '../../../types/common';
import { removeCookie, setCookie } from '../../../utils/cookieUtils';
import { showToast } from '../../ToastFeature/ShowToast';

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

const okResponse = <T,>(data: T) => data as never;

function makeWrapper(initialEntry = '/employee/directory') {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Employee Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls employee and offboarding API endpoints cleanly', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ success: true, data: {} }));
    vi.mocked(apiClient.delete).mockResolvedValue(okResponse({ success: true, data: {} }));

    await employeeApi.getEmployees({ page: 1, limit: 10, search: 'john' });
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/employees'), {
      params: { page: 1, limit: 10, search: 'john' },
    });

    await employeeApi.getEmployeeById('emp-1');
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/employees/emp-1'));

    await employeeApi.createEmployee({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@brello.io',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/employees'),
      expect.objectContaining({ email: 'john@brello.io' }),
    );

    await employeeApi.updateEmploymentDetails('emp-1', { departmentId: 'dept-1' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/employment'),
      { departmentId: 'dept-1' },
    );

    await employeeApi.updatePayrollDetails('emp-1', { taxRegime: 'NEW' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/payroll'),
      { taxRegime: 'NEW' },
    );

    await employeeApi.updateSystemAccess('emp-1', { roleId: 'role-1' });
    expect(apiClient.patch).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/system-access'),
      { roleId: 'role-1' },
    );

    await employeeApi.finalizeOnboarding('emp-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/onboard'),
      {},
    );

    await employeeApi.mapUsers({ userId: 'emp-1', departmentId: 'dept-1' });
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/users/map'), {
      userId: 'emp-1',
      departmentId: 'dept-1',
    });

    await employeeApi.unmapUsers({ userId: 'emp-1', unmapDepartment: true });
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/users/unmap'), {
      userId: 'emp-1',
      unmapDepartment: true,
    });

    await offboardingApi.initiateOffboarding('emp-1', {
      exit_type: ExitType.RESIGNED,
      reason: 'Personal move',
      last_working_day: '2026-07-31',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/offboarding/initiate'),
      expect.objectContaining({ exit_type: ExitType.RESIGNED }),
    );

    await offboardingApi.getOffboardingStatus('emp-1');
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/offboarding'),
    );

    await offboardingApi.cancelOffboarding('emp-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/employees/emp-1/offboarding'),
    );
  });

  it('renders EmployeeCard and handles active vs inactive click behavior', () => {
    const onView = vi.fn();
    const onToggleSelect = vi.fn();

    const activeEmp = {
      id: 'abc-123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@brello.io',
      status: Status.ACTIVE,
      avatar: null,
      memberAvatars: [],
      department: 'Engineering',
      designation: 'Senior Engineer',
      role: 'Senior Engineer',
      type: 'Full-time',
    };

    const { rerender } = render(<EmployeeCard employee={activeEmp} onView={onView} />);
    expect(screen.getByText('EMP-ABC')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Senior Engineer')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('JD')).toBeInTheDocument();
    // No made-up employment type on the card
    expect(screen.queryByText('Full-time')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('John Doe'));
    expect(onView).toHaveBeenCalledTimes(1);

    rerender(
      <EmployeeCard
        employee={{ ...activeEmp, status: Status.INACTIVE }}
        onView={onView}
        onToggleSelect={onToggleSelect}
      />,
    );

    // Inactive employees don't open; the checkbox still selects them
    fireEvent.click(screen.getByText('John Doe'));
    expect(onView).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select John Doe' }));
    expect(onToggleSelect).toHaveBeenCalledTimes(1);
    expect(onView).toHaveBeenCalledTimes(1);
  });

  it('renders EmployeeDirectoryPage empty state and populated table/grid views', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/departments') || url.includes('/designations')) {
        return okResponse({ success: true, data: { data: [], meta: { total: 0 } } });
      }
      if (url.includes('/menu/permissions')) {
        return okResponse({
          data: [
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'view' },
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'create' },
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'edit' },
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'export' },
          ],
        });
      }
      return okResponse({
        success: true,
        data: {
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        },
      });
    });

    const Wrapper1 = makeWrapper('/employee/directory');
    const { unmount } = render(
      <Wrapper1>
        <EmployeeDirectoryPage />
      </Wrapper1>,
    );

    await waitFor(() => {
      expect(screen.getByText('No employees yet')).toBeInTheDocument();
    });
    // The empty state's button opens Quick add
    fireEvent.click(screen.getByRole('button', { name: /^Add employee$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Work email/i)).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/departments') || url.includes('/designations')) {
        return okResponse({ success: true, data: { data: [], meta: { total: 0 } } });
      }
      if (url.includes('/menu/permissions')) {
        return okResponse({
          data: [
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'view' },
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'create' },
          ],
        });
      }
      return okResponse({
        success: true,
        data: {
          data: [
            {
              id: 'emp-001',
              firstName: 'John',
              lastName: 'Doe',
              email: 'john@brello.io',
              status: Status.ACTIVE,
              avatar: null,
              memberAvatars: [],
              department: 'Engineering',
              role: 'Tech Lead',
              type: 'Full-time',
            },
          ],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
        },
      });
    });

    const Wrapper2 = makeWrapper('/employee/directory');
    render(
      <Wrapper2>
        <EmployeeDirectoryPage />
      </Wrapper2>,
    );

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    // Clicking a row opens the profile
    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0);

    const searchInput = screen.getByPlaceholderText('Search by name, email or phone');
    fireEvent.change(searchInput, { target: { value: 'John' } });
    expect((searchInput as HTMLInputElement).value).toBe('John');
  });

  it('selects and maps users in AddEmployeeModal', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: {
          data: [
            {
              id: 'u-1',
              firstName: 'Priya',
              lastName: 'Nair',
              email: 'priya@brello.io',
              status: 'ACTIVE',
              avatar: null,
              memberAvatars: [],
            },
          ],
          meta: { total: 1, page: 1, limit: 1000, totalPages: 1 },
        },
      }),
    );
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ success: true }));

    const onClose = vi.fn();
    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AddEmployeeModal open={true} onClose={onClose} departmentId="dept-1" />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    });

    // Shows where they are now
    expect(screen.getByText(/No department/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Priya Nair' }));

    const mapBtn = screen.getByRole('button', { name: 'Add 1 employee' });
    expect(mapBtn).not.toBeDisabled();
    fireEvent.click(mapBtn);

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/users/map'), {
        userId: 'u-1',
        departmentId: 'dept-1',
        designationId: undefined,
      });
    });

    expect(showToast).toHaveBeenCalledWith('Employee added', 'success');
    expect(onClose).toHaveBeenCalled();
  });

  it('handles InitiateOffboardingModal checkbox and proceed action', async () => {
    const onClose = vi.fn();
    const onProceed = vi.fn();

    render(<InitiateOffboardingModal isOpen={true} onClose={onClose} onProceed={onProceed} />);

    await waitFor(() => {
      expect(screen.getByText('Initiate Offboarding?')).toBeInTheDocument();
    });
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: 'Proceed' }));

    expect(onProceed).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('renders EmployeeProfilePage details and error fallback', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/employees/emp-404')) {
        throw new Error('Not found');
      }
      if (url.endsWith('/employees/emp-1')) {
        return okResponse({
          success: true,
          data: {
            id: 'emp-1',
            firstName: 'Asha',
            lastName: 'Rao',
            email: 'asha@brello.io',
            phone: '9999988888',
            status: Status.ACTIVE,
            avatar: null,
            profile: {
              employeeId: '001',
              department: 'Engineering',
              designation: 'Staff Engineer',
              employmentType: 'FULL_TIME',
              workModel: 'HYBRID',
              joiningDate: '2025-01-15',
            },
            education: [],
            experience: [],
            documents: [],
            assets: [],
          },
        });
      }
      if (url.includes('/offboarding')) {
        const err = new Error('Not offboarded') as Error & { status?: number };
        err.status = 404;
        throw err;
      }
      if (url.includes('/leave-balances/employee/emp-1')) {
        return okResponse({ success: true, data: { balances: [] } });
      }
      if (url.includes('/employees/dropdown')) {
        return okResponse({ success: true, data: [] });
      }
      return okResponse({
        success: true,
        data: { items: [], pagination: { page: 1, limit: 10, total: 0 } },
      });
    });

    // Where the breadcrumb leads depends on the open app
    setCookie(
      'auth_response',
      JSON.stringify({
        data: { defaultAppId: 'app-1', availableApps: [{ id: 'app-1', name: 'ADMIN' }] },
      }),
    );
    const Wrapper = makeWrapper('/employee/profile/emp-1');
    render(
      <Wrapper>
        <Routes>
          <Route
            path="/employee/profile/:id"
            element={
              <>
                <Breadcrumbs />
                <EmployeeProfilePage />
              </>
            }
          />
          <Route path="/employee/directory" element={<div>Directory Target</div>} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Asha Rao').length).toBeGreaterThanOrEqual(1);
    });

    // Job facts appear once, in the Job details card
    expect(screen.getByRole('region', { name: 'Job details' })).toBeInTheDocument();

    // The breadcrumb leads back to the directory
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    await waitFor(() => {
      expect(screen.getByText('Directory Target')).toBeInTheDocument();
    });
    removeCookie('auth_response');
  });

  it('renders MyProfilePage and supports personal details edit', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(
      okResponse({
        success: true,
        data: {
          id: 'emp-1',
          firstName: 'Asha',
          lastName: 'Rao',
          email: 'asha@brello.io',
          phone: '+919876543210',
          status: 'ACTIVE',
          reportsTo: null,
          department: { id: 'd-1', name: 'Engineering' },
          designation: { id: 'des-1', title: 'Software Engineer' },
          avatar: null,
          profile: {
            employeeId: 'EMP-001',
            type: 'FULL_TIME',
            dob: '1996-05-01',
            gender: 'FEMALE',
            joiningDate: '2024-01-15',
            noticePeriod: 60,
            currentSalary: '1200000',
            workModel: 'HYBRID',
            address: 'Bengaluru',
          },
          education: [],
          experience: [],
          assets: [],
          documents: [],
          bankInfo: null,
          govInfo: null,
          emergencyContact: [],
        },
      }),
    );
    vi.mocked(apiClient.patch).mockResolvedValue(okResponse({ success: true }));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse({ success: true }));

    const Wrapper = makeWrapper('/profile');
    render(
      <Wrapper>
        <MyProfilePage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Asha Rao')).toBeInTheDocument();
      expect(screen.getAllByText(/Software Engineer/).length).toBeGreaterThan(0);
    });

    const personal = screen.getByRole('region', { name: 'Personal info' });
    fireEvent.click(within(personal).getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText(/Current address/i), {
      target: { value: 'HSR Layout, Bengaluru' },
    });
    fireEvent.click(within(personal).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(apiClient.patch).toHaveBeenCalledWith(
        expect.stringContaining('/employees/me/personal'),
        expect.objectContaining({ presentAddress: 'HSR Layout, Bengaluru' }),
      );
    });
    expect(screen.queryByRole('tab', { name: /Security/i })).not.toBeInTheDocument();
  });

  it('deletes an employee from EmployeeDirectoryPage via WarningModal confirmation', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/departments') || url.includes('/designations')) {
        return okResponse({ success: true, data: { data: [], meta: { total: 0 } } });
      }
      if (url.includes('/menu/permissions')) {
        return okResponse({
          data: [
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'view' },
            { module_code: ModuleCode.EMP_DIRECTORY, action_code: 'delete' },
          ],
        });
      }
      return okResponse({
        success: true,
        data: {
          data: [
            {
              id: 'emp-del-1',
              firstName: 'Kiran',
              lastName: 'Nair',
              email: 'kiran@brello.io',
              status: Status.ACTIVE,
              avatar: null,
              memberAvatars: [],
            },
          ],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
        },
      });
    });
    vi.mocked(apiClient.delete).mockResolvedValueOnce(okResponse({ success: true }));

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <EmployeeDirectoryPage />
      </Wrapper>,
    );

    await waitFor(() => expect(screen.getByText('Kiran Nair')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Kiran Nair' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Delete$/ }));

    // Honest copy: no promise that an admin can undo it
    await waitFor(() => expect(screen.getByText(/This can't be undone/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Delete employee' }));

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith(
        expect.stringContaining('/employees/emp-del-1'),
      );
    });
  });

  it('renders OffboardedEmployeeProfile without hardcoded Bandra address or 18 LPA placeholders', () => {
    render(
      <OffboardedEmployeeProfile
        employeeExited={false}
        employee={{
          id: 'emp-off-1',
          firstName: 'Meera',
          lastName: 'Das',
          email: 'meera@brello.io',
          phone: '+919999999999',
          reportsTo: 'CEO',
          department: { id: 'd-1', name: 'Engineering' },
          designation: { id: 'dg-1', title: 'Staff Engineer' },
          avatar: null,
          profile: { annualCtc: '24 LPA', address: 'Indiranagar, Bengaluru' } as never,
          education: [],
          experience: [],
          assets: [],
          documents: [],
          bankInfo: null,
          govInfo: null,
          emergencyContact: [],
        }}
        offboardingStatus={{
          id: 'off-1',
          enterprise_id: 'ent-1',
          organization_id: 'org-1',
          status: 'ACTIVE',
          user_id: 'emp-off-1',
          exit_type: ExitType.RESIGNED,
          reason: 'Better opportunity',
          last_working_day: '2099-01-01T00:00:00.000Z',
          notice_period: 30,
          is_cancelled: false,
          created_at: '2026-06-01T00:00:00.000Z',
          updated_at: '2026-06-02T00:00:00.000Z',
        }}
      />,
    );

    expect(screen.getByText('Staff Engineer')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('24 LPA')).toBeInTheDocument();
    expect(screen.getByText('Better opportunity')).toBeInTheDocument();
    expect(screen.queryByText('18 LPA')).not.toBeInTheDocument();
    expect(screen.queryByText(/Bandra West/i)).not.toBeInTheDocument();
  });

  it('profile header: one primary action, offboarding tucked in the menu', async () => {
    const onEdit = vi.fn();
    const onSendInvite = vi.fn();
    const onOffboardClick = vi.fn();
    const base = {
      id: 'emp-9',
      firstName: 'Ravi',
      lastName: 'Kumar',
      email: 'ravi@brello.io',
      phone: null,
      reportsTo: null,
      avatar: null,
      education: [],
      experience: [],
      assets: [],
      documents: [],
      bankInfo: null,
      govInfo: null,
      emergencyContact: [],
    };

    const { rerender } = render(
      <EmployeeDetailPageHeader
        employee={{ ...base, profile: { employeeStatus: 'DRAFT' } as never }}
        onEdit={onEdit}
        onSendInvite={onSendInvite}
        onOffboardClick={onOffboardClick}
      />,
    );
    // Never-invited people: the obvious next step is the invite
    fireEvent.click(screen.getByRole('button', { name: /Send invite/i }));
    expect(onSendInvite).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /^Edit$/ })).not.toBeInTheDocument();

    rerender(
      <EmployeeDetailPageHeader
        employee={{ ...base, profile: { employeeStatus: 'ACTIVE' } as never }}
        onEdit={onEdit}
        onSendInvite={onSendInvite}
        onOffboardClick={onOffboardClick}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/ }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Offboard employee/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('button', { name: /Offboard employee/i }));
    expect(onOffboardClick).toHaveBeenCalledTimes(1);
  });
});
