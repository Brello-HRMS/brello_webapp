import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { apiClient } from '../../../lib/axios';
import * as projectApi from '../api/projectApi';
import * as timesheetApi from '../api/timesheet';
import { ProjectPriority, ProjectStatus, ProjectType } from '../types/projectEnums';
import { projectSchema } from '../schemas/projectSchema';
import { AddProjectModal } from '../components/AddProjectModal';
import ProjectPage from '../../../pages/project/ProjectPage';
import ProjectDetailPage from '../../../pages/project/ProjectDetailPage';
import TimesheetPage from '../../../pages/project/timesheet/TimesheetPage';
import { ModuleCode, ActionCode } from '../../../enum/modules';

import type { ReactNode } from 'react';
import type { Project } from '../types/projectType';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../../features/ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const okResponse = <T,>(data: T) => ({ success: true, data, timestamp: '2026-03-01' }) as never;

function makeWrapper(initialEntry = '/projects') {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleProject: Project = {
  id: 'proj-1234-5678',
  enterprise_id: 'ent-1',
  organization_id: 'org-1',
  status: 'ACTIVE',
  code: 'PRJ-01',
  description: 'Core platform overhaul',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-02T00:00:00Z',
  modified_by: null,
  modified_at: null,
  deleted_by: null,
  deleted_at: null,
  client_id: 'client-1',
  client: {
    id: 'client-1',
    enterprise_id: 'ent-1',
    organization_id: 'org-1',
    status: 'ACTIVE',
    code: 'CL-01',
    description: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    modified_by: null,
    modified_at: null,
    deleted_by: null,
    deleted_at: null,
    name: 'Acme Corp',
    poc_name: 'Jane Doe',
    poc_email: 'jane@acme.com',
    poc_phone: '+91 9000000000',
    address: 'Bengaluru',
    logo: null,
  },
  name: 'Brello Core Rebuild',
  project_type: ProjectType.CLIENT,
  project_status: ProjectStatus.ACTIVE,
  priority: ProjectPriority.HIGH,
  start_date: '2026-03-01',
  end_date: '2026-09-30',
  team: [
    {
      id: 'tm-1',
      project_id: 'proj-1234-5678',
      user_id: 'user-1111-2222',
      role: 'Tech Lead',
      is_lead: true,
      assigned_at: '2026-03-01T00:00:00Z',
      assigned_by: 'admin-1',
      user: {
        id: 'user-1111-2222',
        enterprise_id: 'ent-1',
        organization_id: 'org-1',
        status: 'ACTIVE',
        code: null,
        description: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        modified_by: null,
        modified_at: null,
        deleted_by: null,
        deleted_at: null,
        first_name: 'Vikram',
        middle_name: null,
        last_name: 'Rao',
        email: 'vikram@brello.io',
        phone: '+91 9999999999',
        is_platform_admin: false,
        reports_to_id: null,
        department_id: null,
        designation_id: null,
        user_profile_id: null,
        plan_id: null,
        last_access_app_id: null,
        avatar: null,
      },
    },
  ],
};

describe('Project & Timesheet Feature API, Components & Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls projectApi and timesheet API endpoints accurately', async () => {
    vi.mocked(apiClient.get).mockResolvedValue(okResponse([]));
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleProject));
    vi.mocked(apiClient.put).mockResolvedValue(sampleProject as never);
    vi.mocked(apiClient.patch).mockResolvedValue({ success: true } as never);
    vi.mocked(apiClient.delete).mockResolvedValue({ success: true } as never);

    // projectApi
    await projectApi.getProjects('client-1', { page: 1, limit: 10 });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringContaining('/clients/client-1/projects'),
      { params: { page: 1, limit: 10 } },
    );

    await projectApi.getAllProjects({ search: 'Brello' });
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/projects'), {
      params: { search: 'Brello' },
    });

    await projectApi.getProject('proj-1');
    await projectApi.createProject('client-1', {
      name: 'Alpha',
      project_type: ProjectType.CLIENT,
      project_status: ProjectStatus.ACTIVE,
      priority: ProjectPriority.HIGH,
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/clients/client-1/projects'),
      expect.objectContaining({ name: 'Alpha' }),
    );

    await projectApi.updateProject('proj-1', { name: 'Alpha v2' });
    expect(apiClient.put).toHaveBeenCalledWith(expect.stringContaining('/projects/proj-1'), {
      name: 'Alpha v2',
    });

    await projectApi.deleteProject('proj-1');
    await projectApi.addTeamMembers('proj-1', {
      members: [{ user_id: 'u-1', role: 'Developer', is_lead: false }],
    });
    await projectApi.getProjectTeam('proj-1');
    await projectApi.uploadProjectContract('proj-1', { documentId: 'doc-1' });
    await projectApi.getProjectContracts('proj-1');
    await projectApi.deleteProjectContract('proj-1', 'c-1');
    expect(apiClient.delete).toHaveBeenCalledWith(
      expect.stringContaining('/projects/proj-1/contracts/c-1'),
    );

    // timesheetApi
    await timesheetApi.getTimesheetDashboard();
    await timesheetApi.getTimesheetProjects();
    await timesheetApi.getTimesheetCalendar(2026, 3);
    expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining('/timesheet/calendar'), {
      params: { year: 2026, month: 3 },
    });

    await timesheetApi.createTimesheet({
      project_id: 'proj-1',
      entry_date: '2026-03-10',
      start_time: '09:00',
      end_time: '12:00',
      task_description: 'API integration',
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/timesheet'),
      expect.objectContaining({ task_description: 'API integration' }),
    );

    await timesheetApi.updateTimesheet('ts-1', { task_description: 'Updated task' });
    expect(apiClient.patch).toHaveBeenCalledWith(expect.stringContaining('/timesheet/ts-1'), {
      task_description: 'Updated task',
    });

    await timesheetApi.deleteTimesheet('ts-1');
    expect(apiClient.delete).toHaveBeenCalledWith(expect.stringContaining('/timesheet/ts-1'));
  });

  it('validates projectSchema required fields', () => {
    const invalid = projectSchema.safeParse({
      name: '',
      project_type: ProjectType.INTERNAL,
      project_status: ProjectStatus.ACTIVE,
      priority: ProjectPriority.HIGH,
    });
    expect(invalid.success).toBe(false);

    const valid = projectSchema.safeParse({
      name: 'Platform Migration',
      project_type: ProjectType.CLIENT,
      project_status: ProjectStatus.ACTIVE,
      priority: ProjectPriority.MEDIUM,
    });
    expect(valid.success).toBe(true);
  });

  it('renders ProjectPage empty state and populated table with navigation to ProjectDetailPage', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([]);
      }
      return okResponse({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } });
    });

    const Wrapper = makeWrapper('/projects');
    const { unmount } = render(
      <Wrapper>
        <ProjectPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('No Projects Added Yet')).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.PROJECT_PROJECTS, action_code: ActionCode.EXPORT },
        ]);
      }
      return okResponse({
        data: [sampleProject],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
    });

    const Wrapper2 = makeWrapper('/projects');
    render(
      <Wrapper2>
        <Routes>
          <Route path="/projects" element={<ProjectPage />} />
          <Route
            path="/project/clients/:clientId/projects/:projectId"
            element={<div>Project Detail Target</div>}
          />
        </Routes>
      </Wrapper2>,
    );

    await waitFor(() => {
      expect(screen.getByText('Project Management')).toBeInTheDocument();
      expect(screen.getByText('Brello Core Rebuild')).toBeInTheDocument();
      expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('View'));
    await waitFor(() => {
      expect(screen.getByText('Project Detail Target')).toBeInTheDocument();
    });
  });

  it('renders ProjectDetailPage header, team table, contracts, and handles not-found state', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/projects/proj-1234-5678')) {
        return okResponse(sampleProject);
      }
      if (url.endsWith('/projects/proj-1234-5678/contracts')) {
        return okResponse([
          {
            id: 'c-1',
            project_id: 'proj-1234-5678',
            file_name: 'MSA-2026.pdf',
            file_url: 'https://files.local/msa.pdf',
            file_type: 'application/pdf',
            uploaded_at: '2026-03-01T00:00:00Z',
            uploaded_by: 'admin-1',
            document_id: 'doc-1',
          },
        ]);
      }
      return okResponse(null);
    });

    const Wrapper = makeWrapper('/project/clients/client-1/projects/proj-1234-5678');
    const { unmount } = render(
      <Wrapper>
        <Routes>
          <Route
            path="/project/clients/:clientId/projects/:projectId"
            element={<ProjectDetailPage />}
          />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Brello Core Rebuild')).toBeInTheDocument();
      expect(screen.getByText('Vikram Rao')).toBeInTheDocument();
      expect(screen.getByText('Tech Lead')).toBeInTheDocument();
      expect(screen.getByText('MSA-2026.pdf')).toBeInTheDocument();
    });
    unmount();

    vi.mocked(apiClient.get).mockResolvedValue(okResponse(null));
    const WrapperMissing = makeWrapper('/project/clients/client-1/projects/missing');
    render(
      <WrapperMissing>
        <Routes>
          <Route
            path="/project/clients/:clientId/projects/:projectId"
            element={<ProjectDetailPage />}
          />
        </Routes>
      </WrapperMissing>,
    );

    await waitFor(() => {
      expect(screen.getByText('Project not found.')).toBeInTheDocument();
    });
  });

  it('renders AddProjectModal tabs and submits a new project', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/employees/dropdown')) {
        return okResponse([{ id: 'emp-1', name: 'Vikram Rao' }]);
      }
      return okResponse([]);
    });
    vi.mocked(apiClient.post).mockResolvedValue(okResponse(sampleProject));

    const onClose = vi.fn();
    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <AddProjectModal isOpen onClose={onClose} clientId="client-1" />
      </Wrapper>,
    );

    expect(screen.getByText('Add New Project')).toBeInTheDocument();

    // Switch through Team and Contract tabs and back to Basic Info
    fireEvent.click(screen.getByRole('button', { name: /^Team$/i }));
    await waitFor(() => {
      expect(screen.getByText('Assign team members to this project')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Contract$/i }));
    await waitFor(() => {
      expect(screen.getByText('Click to upload contracts')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Basic Info/i }));
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Enter project name')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Enter project name'), {
      target: { value: 'New Client Portal' },
    });

    // Open Project Type select and choose Client
    fireEvent.click(screen.getByRole('button', { name: /Select type/i }));
    await waitFor(() => {
      expect(screen.getByText('Client')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Client'));

    fireEvent.click(screen.getByRole('button', { name: /Create project/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/clients/client-1/projects'),
        expect.objectContaining({
          name: 'New Client Portal',
          project_type: ProjectType.CLIENT,
        }),
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders TimesheetPage summary metrics, filters entries, and resets filters', async () => {
    const todayStr = new Date().toISOString().split('T')[0];

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.PROJECT_TIMESHEET, action_code: ActionCode.CREATE },
          { module_code: ModuleCode.PROJECT_TIMESHEET, action_code: ActionCode.EDIT },
          { module_code: ModuleCode.PROJECT_TIMESHEET, action_code: ActionCode.DELETE },
        ]);
      }
      if (url.includes('/timesheet/dashboard')) {
        return okResponse({
          project_count: 2,
          hours_this_week: '12:30',
          hours_this_month: '48:00',
          assigned_projects: [{ project_id: 'proj-1', project_name: 'Brello Core' }],
        });
      }
      if (url.includes('/timesheet/projects')) {
        return okResponse([
          { project_id: 'proj-1', project_name: 'Brello Core' },
          { project_id: 'proj-2', project_name: 'Mobile App' },
        ]);
      }
      if (url.includes('/timesheet/calendar')) {
        return okResponse({
          year: 2026,
          month: 3,
          calendar: [
            {
              date: todayStr,
              entries: [
                {
                  id: 'ts-1',
                  project_id: 'proj-1',
                  project_name: 'Brello Core',
                  start_time: '09:00',
                  end_time: '13:00',
                  worked_minutes: 240,
                  worked_hours: '04:00',
                  task_description: 'Frontend tests',
                  note: null,
                  submission_status: 'SUBMITTED',
                },
              ],
            },
          ],
        });
      }
      return okResponse([]);
    });

    const Wrapper = makeWrapper();
    render(
      <Wrapper>
        <TimesheetPage />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText('Timesheets')).toBeInTheDocument();
      expect(screen.getByText('Projects Assigned')).toBeInTheDocument();
      expect(screen.getByText('12.5h')).toBeInTheDocument();
      expect(screen.getByText('48h')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search description or projects...');
    fireEvent.change(searchInput, { target: { value: 'Mobile' } });

    const resetBtn = await screen.findByRole('button', { name: /Reset/i });
    fireEvent.click(resetBtn);

    expect((searchInput as HTMLInputElement).value).toBe('');
  });

  it('renders ProjectPage in employee mode using GET /projects/my and navigates to /project/me/:id', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([{ module_code: ModuleCode.EMP_PROJECT, action_code: ActionCode.VIEW }]);
      }
      if (url.includes('/projects/my-projects')) {
        return okResponse([sampleProject]);
      }
      return okResponse(sampleProject);
    });

    const Wrapper = makeWrapper('/project/me');
    render(
      <Wrapper>
        <Routes>
          <Route path="/project/me" element={<ProjectPage mode="employee" />} />
          <Route path="/project/me/:projectId" element={<div>Employee Project Detail</div>} />
        </Routes>
      </Wrapper>,
    );

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(
        expect.stringContaining('/projects/my-projects'),
        expect.any(Object),
      );
      expect(screen.getByText('Brello Core Rebuild')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle('View'));
    await waitFor(() => {
      expect(screen.getByText('Employee Project Detail')).toBeInTheDocument();
    });
  });

  it('supports Team Approvals tab and approve workflow in TimesheetPage admin mode', async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.includes('/permissions')) {
        return okResponse([
          { module_code: ModuleCode.PROJECT_TIMESHEET, action_code: ActionCode.VIEW },
          { module_code: ModuleCode.PROJECT_TIMESHEET, action_code: ActionCode.APPROVE },
        ]);
      }
      if (url.includes('/timesheet/dashboard')) {
        return okResponse({
          project_count: 1,
          hours_this_week: '04:00',
          hours_this_month: '16:00',
          assigned_projects: [],
        });
      }
      if (url.includes('/timesheet/projects')) {
        return okResponse([]);
      }
      if (url.includes('/timesheet/calendar')) {
        return okResponse({ year: 2026, month: 6, calendar: [] });
      }
      if (url.includes('/timesheet/admin/entries')) {
        return okResponse({
          items: [
            {
              id: 'ts-adm-1',
              user_id: 'emp-1',
              employee_name: 'Riya Sen',
              project_id: 'proj-1',
              project_name: 'Core App',
              entry_date: '2026-06-10',
              start_time: '09:00',
              end_time: '12:00',
              worked_minutes: 180,
              worked_hours: '03:00',
              task_description: 'Fixed billing UI',
              note: null,
              submission_status: 'SUBMITTED',
            },
          ],
          pagination: { page: 1, limit: 50, total: 1 },
        });
      }
      return okResponse({});
    });
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      okResponse({ success: true, submission_status: 'APPROVED' }),
    );

    const Wrapper = makeWrapper('/project/timesheet');
    render(
      <Wrapper>
        <TimesheetPage mode="admin" />
      </Wrapper>,
    );

    await waitFor(() => expect(screen.getByText('Team Approvals')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Team Approvals'));

    await waitFor(() => {
      expect(screen.getByText('Riya Sen')).toBeInTheDocument();
      expect(screen.getByText('Fixed billing UI')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/timesheet/ts-adm-1/approve'),
      );
    });
  });
});
