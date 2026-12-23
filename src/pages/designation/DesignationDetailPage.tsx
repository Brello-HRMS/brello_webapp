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
import { useDesignations } from '../../features/designation/hooks/useDesignations';
import { useMemberEmployees } from '../../features/employee/hooks/useMemberEmployees';
import { useUnmapEmployee } from '../../features/employee/hooks/useUnmapEmployee';
import { AddEmployeeModal } from '../../features/employee/components/AddEmployeeModal/AddEmployeeModal';
import { useDebounce } from '../../hooks/useDebounce';
import { SortOrder, Status } from '../../types/common';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import styles from './DesignationDetailPage.module.scss';

import type { SortOption } from '../../components/common';

const SORT_OPTIONS: SortOption[] = [
  { label: 'Alphabetical (A-Z)', value: `title:${SortOrder.ASC}` },
  { label: 'Alphabetical (Z-A)', value: `title:${SortOrder.DESC}` },
];

const DesignationDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSort, setSelectedSort] = useState(`title:${SortOrder.ASC}`);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const navigate = useNavigate();

  const { data: response, isLoading: isDesignationLoading } = useDesignations({ limit: 100 });
  const designation = response?.data?.find((desig) => desig.id === id);
  useBreadcrumbLabel(id, designation?.title);

  const { mutate: unmapUsers, isPending: isUnmapping } = useUnmapEmployee();

  useEffect(() => {
    if (!isDesignationLoading && designation && designation.status === Status.INACTIVE) {
      navigate('/organisation/designation');
    }
  }, [designation, isDesignationLoading, navigate]);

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
    designationId: id,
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
        title={`${designation?.title} Designation`}
        titleExtra={<span className={styles.memberCount}>{memberCount} Members</span>}
        subtitle={<span className={styles.codeValue}>Code: {designation?.code}</span>}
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
              filename={`${(designation?.title || 'designation').toLowerCase().replace(/\s+/g, '_')}_members.xlsx`}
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
          description="Something went wrong while fetching employees for this designation. Please try again."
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
        description={`Are you sure want to unmap the ${Object.keys(rowSelection).length} selected employees from this designation?`}
        actionLabel="Remove"
        isActionLoading={isUnmapping}
        onAction={() => {
          const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);
          if (selectedIds.length === 0) return;

          unmapUsers(
            { userIds: selectedIds, unmapDesignation: true },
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
        designationId={id}
      />
    </div>
  );
};

export default DesignationDetailPage;
