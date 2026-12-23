import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';

import {
  Button,
  DataTable,
  ExcelExport,
  ListControls,
  NoDataFound,
  PageHeader,
  WarningModal,
} from '../../components/common';
import { employeeColumns } from '../../features/department/columns/employeeColumns';
import { useDepartments } from '../../features/department/hooks/useDepartments';
import { useMemberEmployees } from '../../features/employee/hooks/useMemberEmployees';
import { useUnmapEmployee } from '../../features/employee/hooks/useUnmapEmployee';
import { AddEmployeeModal } from '../../features/employee/components/AddEmployeeModal/AddEmployeeModal';
import { useDebounce } from '../../hooks/useDebounce';
import { SortOrder, Status } from '../../types/common';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import styles from './DepartmentDetailPage.module.scss';

import type { SortOption } from '../../components/common';

const SORT_OPTIONS: SortOption[] = [
  { label: 'Alphabetical (A-Z)', value: `name:${SortOrder.ASC}` },
  { label: 'Alphabetical (Z-A)', value: `name:${SortOrder.DESC}` },
];

const DepartmentDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSort, setSelectedSort] = useState(`name:${SortOrder.ASC}`);

  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const navigate = useNavigate();

  const { data: response, isLoading: isDepartmentLoading } = useDepartments({ limit: 100 });
  const department = response?.data?.data?.find((department) => department.id === id);
  useBreadcrumbLabel(id, department?.name);

  const { mutate: unmapUsers, isPending: isUnmapping } = useUnmapEmployee();

  useEffect(() => {
    if (!isDepartmentLoading && department && department.status === Status.INACTIVE) {
      navigate('/organisation/department');
    }
  }, [department, isDepartmentLoading, navigate]);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [, sortOrder] = selectedSort.split(':');

  const {
    employees,
    total: memberCount,
    pageCount,
    isLoading: isEmployeesLoading,
    isError: isEmployeesError,
    refetch: refetchEmployees,
    fetchAll,
  } = useMemberEmployees({
    departmentId: id,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
    search: debouncedSearchQuery,
    sortOrder,
  });

  // A new search or sort starts again from the first page
  const resetToFirstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

  return (
    <div className={styles.container}>
      <PageHeader
        title={`${department?.name} Department`}
        titleExtra={<span className={styles.memberCount}>{memberCount} Members</span>}
        subtitle={<span className={styles.codeValue}>Code: {department?.code}</span>}
        actions={
          <>
            <ExcelExport
              onExportData={async () =>
                (await fetchAll()).map((emp) => ({
                  Name: `${emp.firstName} ${emp.lastName}`.trim(),
                  Email: emp.email || '',
                  Phone: emp.phone || '',
                  Status: emp.status || '',
                }))
              }
              filename={`${(department?.name || 'department').toLowerCase().replace(/\s+/g, '_')}_members.xlsx`}
              sheetName="Members"
              buttonText="Export"
              variant="secondary"
              disabled={memberCount === 0}
            />
            <Button variant="primary" onClick={() => setIsAddEmployeeModalOpen(true)}>
              <Plus size={16} />
              Add employee
            </Button>
          </>
        }
      />

      <ListControls
        searchPlaceholder="Search employee..."
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          resetToFirstPage();
        }}
        viewType="table"
        onViewTypeChange={() => {}} // Only table view for now as per design
        sortOptions={SORT_OPTIONS}
        selectedSort={selectedSort}
        onSortChange={(value) => {
          setSelectedSort(value);
          resetToFirstPage();
        }}
        filterOptions={[]}
        selectedFilter=""
        onFilterChange={() => {}}
        filterTitle="Filters"
        showViewSwitcher={false}
        selectedCount={Object.keys(rowSelection).length}
        onDelete={() => setShowDeleteModal(true)}
      />

      {isEmployeesError ? (
        <NoDataFound
          title="Couldn't load employees"
          description="Something went wrong while fetching employees for this department. Please try again."
          buttonText="Retry"
          onButtonClick={() => refetchEmployees()}
          showButtonIcon={false}
        />
      ) : (
        <DataTable
          columns={employeeColumns}
          data={employees}
          isLoading={isEmployeesLoading}
          pagination={pagination}
          onPaginationChange={setPagination}
          manualPagination
          pageCount={pageCount}
          enableRowSelection
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          rowIdField="id"
        />
      )}

      <WarningModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Remove Selected Employees?"
        description={`Are you sure want to unmap the ${Object.keys(rowSelection).length} selected employees from this department?`}
        actionLabel="Remove"
        isActionLoading={isUnmapping}
        onAction={() => {
          const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);
          if (selectedIds.length === 0) return;

          unmapUsers(
            { userIds: selectedIds, unmapDepartment: true },
            {
              onSuccess: () => {
                setRowSelection({});
                setShowDeleteModal(false);
              },
            },
          );
        }}
      />

      <AddEmployeeModal
        open={isAddEmployeeModalOpen}
        onClose={() => setIsAddEmployeeModalOpen(false)}
        departmentId={id}
      />
    </div>
  );
};

export default DepartmentDetailPage;
