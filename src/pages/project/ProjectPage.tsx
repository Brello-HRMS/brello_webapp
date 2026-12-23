import { useCallback, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import no_project from '../../assets/svg/department/no_department_found.svg';
import {
  Button,
  DataTable,
  ErrorState,
  ExcelExport,
  ListControls,
  NoDataFound,
  PageHeader,
} from '../../components/common';
import { useAllProjects, useMyProjects } from '../../features/project/hooks/useAllProjects';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import { SortOrder } from '../../types/common';
import { ProjectStatus } from '../../features/project/types/projectType';
import { allProjectColumns } from '../../features/project/columns/allProjectsColumns';
import { AddProjectModal } from '../../features/project/components/AddProjectModal';

import styles from './ProjectPage.module.scss';

import type { SortOption, ViewType } from '../../components/common';
import type { Project } from '../../features/project/types/projectType';

const SORT_OPTIONS: SortOption[] = [
  { label: 'Alphabetical (A-Z)', value: `name:${SortOrder.ASC}` },
  { label: 'Alphabetical (Z-A)', value: `name:${SortOrder.DESC}` },
  { label: 'Newest first', value: `created_at:${SortOrder.DESC}` },
  { label: 'Oldest first', value: `created_at:${SortOrder.ASC}` },
];

const STATUS_OPTIONS = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Draft', value: ProjectStatus.DRAFT },
  { label: 'Active', value: ProjectStatus.ACTIVE },
  { label: 'On hold', value: ProjectStatus.ON_HOLD },
  { label: 'Completed', value: ProjectStatus.COMPLETED },
];

interface ProjectPageProps {
  mode?: 'admin' | 'employee';
}

const ProjectPage = ({ mode = 'admin' }: ProjectPageProps) => {
  const isEmployeeMode = mode === 'employee';
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewType, setViewType] = useState<ViewType>('table');
  const [selectedSort, setSelectedSort] = useState(`name:${SortOrder.ASC}`);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  // Multi-select state
  const [isMultiSelectActive, setIsMultiSelectActive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const navigate = useNavigate();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { hasExportAccess, hasCreateAccess } = useModuleAccess(
    isEmployeeMode ? ModuleCode.EMP_PROJECT : ModuleCode.PROJECT_PROJECTS,
  );

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const queryParams = useMemo(() => {
    const [sortBy, sortOrder] = selectedSort.split(':');
    return {
      project_status: selectedStatus === 'ALL' ? undefined : (selectedStatus as ProjectStatus),
      sort_by: sortBy,
      sort_order: sortOrder as SortOrder,
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearchQuery || undefined,
    };
  }, [selectedSort, selectedStatus, pagination, debouncedSearchQuery]);

  const allQuery = useAllProjects(queryParams, { enabled: !isEmployeeMode });
  const myQuery = useMyProjects(queryParams, isEmployeeMode);
  const activeQuery = isEmployeeMode ? myQuery : allQuery;
  const isLoading = activeQuery.isLoading;
  const canCreate = !isEmployeeMode && hasCreateAccess;

  const projectList = useMemo(() => {
    if (isEmployeeMode) {
      const raw = myQuery.data?.data;
      if (Array.isArray(raw)) return raw;
      return [];
    }
    return Array.isArray(allQuery.data?.data?.data) ? allQuery.data.data.data : [];
  }, [isEmployeeMode, myQuery.data, allQuery.data]);
  const pageCount = isEmployeeMode ? 1 : allQuery.data?.data?.meta?.totalPages || 0;

  const excelExportData = useMemo(() => {
    const dataToExport = isMultiSelectActive
      ? projectList.filter((project) => selectedIds[project.id])
      : projectList;

    return dataToExport.map((project) => ({
      Name: project.name,
      Client: project.client?.name || '-',
      Type: project.project_type,
      Status: project.project_status,
      Priority: project.priority,
      'Start Date': project.start_date,
      'End Date': project.end_date,
    }));
  }, [projectList, isMultiSelectActive, selectedIds]);

  const handleView = useCallback(
    (project: Project) => {
      navigate(
        isEmployeeMode
          ? `/project/me/${project.id}`
          : `/project/clients/${project.client_id}/projects/${project.id}`,
      );
    },
    [navigate, isEmployeeMode],
  );

  const addProjectModal = canCreate && (
    <AddProjectModal
      isOpen={isAddOpen}
      onClose={() => setIsAddOpen(false)}
      onCreated={(project) =>
        navigate(`/project/clients/${project.client_id}/projects/${project.id}`)
      }
    />
  );

  if (activeQuery.isError && projectList.length === 0) {
    return (
      <ErrorState
        title="Couldn't load projects"
        onRetry={() => {
          activeQuery.refetch();
        }}
      />
    );
  }

  // Main empty state
  if (!isLoading && projectList.length === 0 && !debouncedSearchQuery && selectedStatus === 'ALL') {
    return (
      <>
        <NoDataFound
          title={isEmployeeMode ? 'No projects assigned to you yet' : 'No client projects yet'}
          description={
            isEmployeeMode
              ? 'Client projects you are added to will appear here.'
              : 'Create a project for one of your clients so the team can log time against it.'
          }
          noDataImage={no_project}
          noDataImageAlt="No project found"
          buttonText={canCreate ? 'New project' : undefined}
          onButtonClick={canCreate ? () => setIsAddOpen(true) : undefined}
          showButtonIcon={canCreate}
        />
        {addProjectModal}
      </>
    );
  }

  return (
    <div className={` ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title={isEmployeeMode ? 'My client projects' : 'Client projects'}
        subtitle={
          isEmployeeMode
            ? 'Client projects you log time against.'
            : 'Billable work for your clients. Team tasks live in Work.'
        }
        actions={
          <>
            {hasExportAccess && (
              <ExcelExport
                data={excelExportData}
                filename="projects.xlsx"
                sheetName="Projects"
                buttonText={
                  isMultiSelectActive
                    ? `Export selected (${Object.values(selectedIds).filter(Boolean).length})`
                    : 'Export all'
                }
                variant="secondary"
                disabled={
                  isMultiSelectActive && Object.values(selectedIds).filter(Boolean).length === 0
                }
              />
            )}
            {canCreate && (
              <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                <Plus size={16} />
                New project
              </Button>
            )}
          </>
        }
      />

      <ListControls
        searchPlaceholder="Search projects..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewType={viewType}
        showViewSwitcher={false}
        onViewTypeChange={setViewType}
        sortOptions={SORT_OPTIONS}
        selectedSort={selectedSort}
        onSortChange={setSelectedSort}
        filterOptions={STATUS_OPTIONS}
        selectedFilter={selectedStatus}
        onFilterChange={setSelectedStatus}
        filterTitle="Filters"
        showMultiSelect={true}
        isMultiSelectActive={isMultiSelectActive}
        onMultiSelectToggle={() => {
          setIsMultiSelectActive(!isMultiSelectActive);
          if (isMultiSelectActive) {
            setSelectedIds({});
          }
        }}
      />

      <DataTable
        columns={allProjectColumns()}
        data={projectList}
        isLoading={isLoading}
        onRowClick={handleView}
        emptyMessage={
          <span>
            No projects match these filters.{' '}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => {
                setSearchQuery('');
                setSelectedStatus('ALL');
              }}
            >
              Clear filters
            </button>
          </span>
        }
        pagination={pagination}
        onPaginationChange={setPagination}
        manualPagination={!isEmployeeMode}
        pageCount={pageCount}
        enableRowSelection={isMultiSelectActive}
        rowSelection={selectedIds}
        onRowSelectionChange={setSelectedIds}
        rowIdField="id"
      />
      {addProjectModal}
    </div>
  );
};

export default ProjectPage;
