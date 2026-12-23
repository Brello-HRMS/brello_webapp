import { useCallback, useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import no_department from '../../../assets/svg/department/no_department_found.svg';
import {
  Button,
  DataTable,
  ErrorState,
  ExcelExport,
  ListControls,
  NoDataFound,
  PageHeader,
  Select,
  WarningModal,
} from '../../../components/common';
import { employeeColumns } from '../../../features/employee/columns/employeeColumns';
import { EmployeeCard } from '../../../features/employee/components/EmployeeCard/EmployeeCard';
import { QuickAddEmployee } from '../../../features/employee/components/QuickAddEmployee/QuickAddEmployee';
import { deleteEmployee, getAllEmployees } from '../../../features/employee/api/employee';
import { useEmployees } from '../../../features/employee/hooks/useEmployees';
import { WorkLocation } from '../../../features/employee/types/employeeType';
import { apiErrorMessage } from '../../../features/employee/utils/apiErrorMessage';
import { useDepartments } from '../../../features/department/hooks/useDepartments';
import { useDesignations } from '../../../features/designation/hooks/useDesignations';
import { useDebounce } from '../../../hooks/useDebounce';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';
import { SortOrder, Status } from '../../../types/common';
import { showToast } from '../../../features/ToastFeature/ShowToast';

import styles from './EmployeeDirectoryPage.module.scss';

import type { SortOption, ViewType } from '../../../components/common';
import type { RowAction } from '../../../features/department/components/MasterList/RowActionsMenu';
import type { Employee } from '../../../features/employee/types/employeeType';

const SORT_OPTIONS: SortOption[] = [
  { label: 'Name (A–Z)', value: `first_name:${SortOrder.ASC}` },
  { label: 'Name (Z–A)', value: `first_name:${SortOrder.DESC}` },
  { label: 'Newest first', value: `created_at:${SortOrder.DESC}` },
  { label: 'Oldest first', value: `created_at:${SortOrder.ASC}` },
];

const STATUS_OPTIONS = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Active', value: Status.ACTIVE },
  { label: 'Inactive', value: Status.INACTIVE },
  { label: 'Pending', value: Status.PENDING },
];

const ALL = '';

const LOCATION_OPTIONS = [
  { label: 'All locations', value: ALL },
  { label: 'On-site', value: WorkLocation.ONSITE },
  { label: 'Remote', value: WorkLocation.REMOTE },
  { label: 'Hybrid', value: WorkLocation.HYBRID },
];

const locationLabel = (v?: string | null) =>
  (v && LOCATION_OPTIONS.find((o) => o.value === v)?.label) || '';

const toExportRow = (emp: Employee) => ({
  'First name': emp.firstName,
  'Last name': emp.lastName,
  Email: emp.email,
  Status: emp.employeeStatus || emp.status,
  Department: emp.department || '',
  Designation: emp.designation || '',
  Location: locationLabel(emp.workLocation),
});

const EmployeeDirectoryPage = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewType, setViewType] = useState<ViewType>('table');
  const [selectedSort, setSelectedSort] = useState(`first_name:${SortOrder.ASC}`);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [departmentId, setDepartmentId] = useState(ALL);
  const [designationId, setDesignationId] = useState(ALL);
  const [workLocation, setWorkLocation] = useState(ALL);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasExportAccess } = useModuleAccess(
    ModuleCode.EMP_DIRECTORY,
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEmployee(id),
    onSuccess: (_res, id) => {
      showToast('Employee deleted', 'success');
      setSelectedIds((prev) => ({ ...prev, [id]: false }));
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      setEmployeeToDelete(null);
    },
    onError: (err) => showToast(apiErrorMessage(err, "Couldn't delete the employee"), 'error'),
  });

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const filters = useMemo(() => {
    const [sortBy, sortOrder] = selectedSort.split(':');
    return {
      status: selectedStatus === 'ALL' ? undefined : selectedStatus,
      sort_by: sortBy,
      sort_order: sortOrder as SortOrder,
      search: debouncedSearchQuery.trim() || undefined,
      departmentId: departmentId || undefined,
      designationId: designationId || undefined,
      workLocation: workLocation || undefined,
    };
  }, [
    selectedSort,
    selectedStatus,
    debouncedSearchQuery,
    departmentId,
    designationId,
    workLocation,
  ]);

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useEmployees({
    ...filters,
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
  });
  const employeeList = useMemo(() => response?.data?.data || [], [response]);
  const pageCount = response?.data?.meta?.totalPages || 0;
  const total = response?.data?.meta?.total ?? employeeList.length;

  const { data: departmentsRes } = useDepartments({ limit: 200 });
  const { data: designationsRes } = useDesignations(
    departmentId ? { department_id: departmentId } : undefined,
  );
  const departmentOptions = [
    { label: 'All departments', value: ALL },
    ...(Array.isArray(departmentsRes?.data?.data) ? departmentsRes.data.data : []).map((d) => ({
      label: d.name,
      value: d.id,
    })),
  ];
  const designationOptions = [
    { label: 'All designations', value: ALL },
    ...(Array.isArray(designationsRes?.data) ? designationsRes.data : [])
      .filter((d) => !d.deleted_at)
      .map((d) => ({ label: d.title, value: d.id })),
  ];

  const hasFilters =
    !!debouncedSearchQuery.trim() ||
    selectedStatus !== 'ALL' ||
    !!departmentId ||
    !!designationId ||
    !!workLocation;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setDepartmentId(ALL);
    setDesignationId(ALL);
    setWorkLocation(ALL);
    resetPage();
  };

  const selectedList = Object.keys(selectedIds).filter((id) => selectedIds[id]);

  const openProfile = useCallback(
    (emp: Employee) => navigate(`/employee/profile/${emp.id}`),
    [navigate],
  );

  const getActions = useCallback(
    (emp: Employee): RowAction[] => {
      const actions: RowAction[] = [];
      if (hasEditAccess && emp.status !== Status.INACTIVE) {
        actions.push({
          label: 'Edit profile',
          icon: <Edit2 size={16} />,
          onClick: () => openProfile(emp),
        });
      }
      if (hasDeleteAccess) {
        actions.push({
          label: 'Delete',
          icon: <Trash2 size={16} />,
          danger: true,
          onClick: () => setEmployeeToDelete(emp),
        });
      }
      return actions;
    },
    [hasEditAccess, hasDeleteAccess, openProfile],
  );

  const toggle = useCallback(
    (id: string) => setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] })),
    [],
  );
  const toggleAll = useCallback(
    (ids: string[], value: boolean) =>
      setSelectedIds((prev) => {
        const next = { ...prev };
        ids.forEach((id) => {
          next[id] = value;
        });
        return next;
      }),
    [],
  );

  const columns = useMemo(
    () =>
      employeeColumns({
        pageRows: employeeList,
        selectedIds,
        onToggle: toggle,
        onToggleAll: toggleAll,
        getActions,
      }),
    [employeeList, selectedIds, toggle, toggleAll, getActions],
  );

  const handleExportData = useCallback(async () => {
    try {
      const all = await getAllEmployees(filters);
      const rows = selectedList.length > 0 ? all.filter((e) => selectedIds[e.id]) : all;
      return rows.map(toExportRow);
    } catch {
      showToast("Couldn't export employees. Try again.", 'error');
      return [];
    }
  }, [filters, selectedList.length, selectedIds]);

  const quickAdd = (
    <QuickAddEmployee
      key={isAddOpen ? 'open' : 'closed'}
      open={isAddOpen}
      onClose={() => setIsAddOpen(false)}
    />
  );

  // First run: no employees at all yet
  if (!isLoading && !isError && employeeList.length === 0 && !hasFilters) {
    return (
      <>
        <NoDataFound
          title="No employees yet"
          description="Add your first employee to start building your team."
          noDataImage={no_department}
          noDataImageAlt=""
          buttonText={hasCreateAccess ? 'Add employee' : undefined}
          onButtonClick={hasCreateAccess ? () => setIsAddOpen(true) : undefined}
          showButtonIcon={hasCreateAccess}
        />
        {isAddOpen && quickAdd}
      </>
    );
  }

  const noMatches = (
    <div className={styles.noMatches}>
      <p>No employees match your filters.</p>
      <Button variant="secondary" onClick={clearFilters}>
        Clear filters
      </Button>
    </div>
  );

  const renderContent = () => {
    if (isError) {
      return <ErrorState title="Couldn't load employees" onRetry={() => void refetch()} />;
    }

    if (viewType === 'grid') {
      if (isLoading && employeeList.length === 0) {
        return (
          <div className={styles.grid}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className={styles.cardSkeleton} />
            ))}
          </div>
        );
      }
      if (employeeList.length === 0) return noMatches;
      return (
        <div className={styles.gridContainer}>
          <div className={styles.grid}>
            {employeeList.map((item) => (
              <EmployeeCard
                key={item.id}
                employee={item}
                onView={() => openProfile(item)}
                actions={getActions(item)}
                isSelected={!!selectedIds[item.id]}
                onToggleSelect={() => toggle(item.id)}
              />
            ))}
          </div>
          {pageCount > 1 && (
            <div className={styles.pagination}>
              <span className={styles.paginationInfo}>
                Page <strong>{pagination.pageIndex + 1}</strong> of <strong>{pageCount}</strong>
              </span>
              <div className={styles.paginationControls}>
                <Button
                  variant="secondary"
                  disabled={pagination.pageIndex === 0}
                  onClick={() => setPagination((p) => ({ ...p, pageIndex: p.pageIndex - 1 }))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  disabled={pagination.pageIndex >= pageCount - 1}
                  onClick={() => setPagination((p) => ({ ...p, pageIndex: p.pageIndex + 1 }))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <DataTable
        columns={columns}
        data={employeeList}
        isLoading={isLoading}
        pagination={pagination}
        onPaginationChange={setPagination}
        manualPagination
        pageCount={pageCount}
        rowIdField="id"
        onRowClick={openProfile}
        emptyMessage={hasFilters ? noMatches : undefined}
      />
    );
  };

  return (
    <div className={styles.container}>
      <PageHeader
        title="Employees"
        subtitle={isLoading ? 'View and manage employee profiles.' : `${total} employees`}
        actions={
          <>
            {hasExportAccess && (
              <ExcelExport
                onExportData={handleExportData}
                filename="employees.xlsx"
                sheetName="Employees"
                buttonText={
                  selectedList.length > 0
                    ? `Export selected (${selectedList.length})`
                    : 'Export all'
                }
                variant="secondary"
              />
            )}
            {hasCreateAccess && (
              <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                <Plus size={16} />
                Add employee
              </Button>
            )}
          </>
        }
      />

      <ListControls
        searchPlaceholder="Search by name, email or phone"
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          resetPage();
        }}
        viewType={viewType}
        onViewTypeChange={setViewType}
        sortOptions={SORT_OPTIONS}
        selectedSort={selectedSort}
        onSortChange={(v) => {
          setSelectedSort(v);
          resetPage();
        }}
        filterOptions={STATUS_OPTIONS}
        selectedFilter={selectedStatus}
        onFilterChange={(v) => {
          setSelectedStatus(v);
          resetPage();
        }}
        filterTitle="Status"
      />

      <div className={styles.filterRow}>
        <div className={styles.filter}>
          <Select
            options={departmentOptions}
            value={departmentId}
            onChange={(v) => {
              setDepartmentId(String(v));
              setDesignationId(ALL);
              resetPage();
            }}
            placeholder="All departments"
            labelPrefix="Department:"
          />
        </div>
        <div className={styles.filter}>
          <Select
            options={designationOptions}
            value={designationId}
            onChange={(v) => {
              setDesignationId(String(v));
              resetPage();
            }}
            placeholder="All designations"
            labelPrefix="Designation:"
          />
        </div>
        <div className={styles.filter}>
          <Select
            options={LOCATION_OPTIONS}
            value={workLocation}
            onChange={(v) => {
              setWorkLocation(String(v));
              resetPage();
            }}
            placeholder="All locations"
            labelPrefix="Location:"
          />
        </div>
        {hasFilters && (
          <button type="button" className={styles.linkButton} onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {selectedList.length > 0 && (
        <div className={styles.selectionBar} role="status">
          <span>{selectedList.length} selected</span>
          <button type="button" className={styles.linkButton} onClick={() => setSelectedIds({})}>
            Clear selection
          </button>
        </div>
      )}

      {renderContent()}

      {isAddOpen && quickAdd}

      <WarningModal
        isOpen={!!employeeToDelete}
        onClose={() => setEmployeeToDelete(null)}
        title={
          employeeToDelete
            ? `Delete ${employeeToDelete.firstName} ${employeeToDelete.lastName}?`
            : 'Delete employee?'
        }
        description="They lose access straight away and are removed from the directory. This can't be undone. To keep their records, offboard them from their profile instead."
        actionLabel="Delete employee"
        actionVariant="danger"
        isActionLoading={deleteMutation.isPending}
        onAction={() => {
          if (employeeToDelete) deleteMutation.mutate(employeeToDelete.id);
        }}
      />
    </div>
  );
};

export default EmployeeDirectoryPage;
