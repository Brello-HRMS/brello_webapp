import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, UserMinus } from 'lucide-react';

import {
  Button,
  Checkbox,
  DataTable,
  ErrorState,
  ExcelExport,
  ListControls,
  PageHeader,
  StatusBadge,
  WarningModal,
} from '../../../../components/common';
import { useMemberEmployees } from '../../../employee/hooks/useMemberEmployees';
import { useUnmapEmployee } from '../../../employee/hooks/useUnmapEmployee';
import { AddEmployeeModal } from '../../../employee/components/AddEmployeeModal/AddEmployeeModal';
import { getInitials } from '../../../employee/utils/employeeDisplay';
import { useDebounce } from '../../../../hooks/useDebounce';
import { useModuleAccess } from '../../../../hooks/useModuleAccess';
import { useBreadcrumbLabel } from '../../../../hooks/useBreadcrumbLabel';
import { SortOrder, Status } from '../../../../types/common';

import styles from './MasterDetail.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Employee } from '../../../employee/types/employeeType';
import type { MasterConfig, MasterRecord } from './masterListTypes';

interface MasterDetailPageProps<T extends MasterRecord> {
  config: MasterConfig<T>;
}

/** Members of one department or designation. The record is fetched by id. */
export const MasterDetailPage = <T extends MasterRecord>({ config }: MasterDetailPageProps<T>) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { noun, plural } = config;

  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<string>(SortOrder.ASC);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [showRemove, setShowRemove] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const { hasEditAccess, hasExportAccess } = useModuleAccess(config.moduleCode);
  const record = config.useItem(id);
  const item = record.data;
  const name = item ? config.getName(item) : '';
  useBreadcrumbLabel(id, item ? name : null);

  const { mutate: unmapUsers, isPending: isRemoving } = useUnmapEmployee();
  const debouncedSearch = useDebounce(searchQuery, 300);

  const isDepartment = config.memberFilter === 'departmentId';
  const members = useMemberEmployees({
    departmentId: isDepartment ? id : undefined,
    designationId: isDepartment ? undefined : id,
    pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize,
    search: debouncedSearch,
    sortOrder,
  });

  const selectedIds = Object.keys(selected).filter((k) => selected[k]);
  const resetToFirstPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));

  const columns = useMemo<ColumnDef<Employee>[]>(() => {
    const pageIds = members.employees.map((e) => e.id);
    const allSelected = pageIds.length > 0 && pageIds.every((k) => selected[k]);
    const someSelected = pageIds.some((k) => selected[k]);
    const cols: ColumnDef<Employee>[] = [];
    if (hasEditAccess) {
      cols.push({
        id: 'select',
        size: 48,
        header: () => (
          <Checkbox
            checked={allSelected}
            indeterminate={someSelected && !allSelected}
            aria-label="Select all employees on this page"
            onChange={() =>
              setSelected((prev) => {
                const next = { ...prev };
                pageIds.forEach((k) => {
                  next[k] = !allSelected;
                });
                return next;
              })
            }
          />
        ),
        cell: ({ row }) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Checkbox
              checked={!!selected[row.original.id]}
              onChange={() =>
                setSelected((prev) => ({ ...prev, [row.original.id]: !prev[row.original.id] }))
              }
              aria-label={`Select ${row.original.firstName} ${row.original.lastName}`}
            />
          </span>
        ),
      });
    }
    cols.push(
      {
        id: 'name',
        header: 'Employee',
        size: 280,
        cell: ({ row }) => {
          const emp = row.original;
          const fullName = `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim() || emp.email;
          return (
            <div className={styles.person}>
              <span className={styles.avatar} aria-hidden>
                {emp.avatar ? (
                  <img src={emp.avatar} alt="" />
                ) : (
                  getInitials(emp.firstName, emp.lastName)
                )}
              </span>
              <span className={styles.personText}>
                <span className={styles.personName}>{fullName}</span>
                <span className={styles.personEmail}>{emp.email}</span>
              </span>
            </div>
          );
        },
      },
      {
        id: isDepartment ? 'designation' : 'department',
        header: isDepartment ? 'Designation' : 'Department',
        size: 200,
        cell: ({ row }) =>
          (isDepartment ? row.original.designation : row.original.department) || '—',
      },
      {
        id: 'phone',
        header: 'Phone',
        size: 160,
        cell: ({ row }) => row.original.phone || '—',
      },
      {
        id: 'status',
        header: 'Status',
        size: 130,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    );
    return cols;
  }, [members.employees, selected, hasEditAccess, isDepartment]);

  if (record.isLoading) {
    return (
      <div className={styles.container} aria-busy="true">
        <div className={styles.titleSkeleton} />
        <div className={styles.subtitleSkeleton} />
      </div>
    );
  }

  if (record.isError || !item) {
    return (
      <ErrorState
        title={`Couldn't load this ${noun}`}
        description={`It may have been deleted, or the connection dropped.`}
        onRetry={() => record.refetch()}
      >
        <Link to={config.basePath} className={styles.backLink}>
          Back to {plural}
        </Link>
      </ErrorState>
    );
  }

  const isInactive = item.status === Status.INACTIVE;

  return (
    <div className={styles.container}>
      <PageHeader
        title={name}
        titleExtra={
          <>
            <span className={styles.memberCount}>
              {members.total} {members.total === 1 ? 'employee' : 'employees'}
            </span>
            {isInactive && <StatusBadge status={item.status} />}
          </>
        }
        subtitle={<span className={styles.codeValue}>Code: {item.code}</span>}
        actions={
          <>
            {hasExportAccess && (
              <ExcelExport
                onExportData={async () =>
                  (await members.fetchAll()).map((emp) => ({
                    Name: `${emp.firstName} ${emp.lastName}`.trim(),
                    Email: emp.email || '',
                    Phone: emp.phone || '',
                    Status: emp.status || '',
                  }))
                }
                filename={`${name.toLowerCase().replace(/\s+/g, '_')}_employees.xlsx`}
                sheetName="Employees"
                buttonText="Export"
                variant="secondary"
                disabled={members.total === 0}
              />
            )}
            {hasEditAccess && !isInactive && (
              <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                <Plus size={16} />
                Add employees
              </Button>
            )}
          </>
        }
      />

      <ListControls
        searchPlaceholder="Search employees…"
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          resetToFirstPage();
        }}
        sortOptions={[
          { label: 'Name (A–Z)', value: SortOrder.ASC },
          { label: 'Name (Z–A)', value: SortOrder.DESC },
        ]}
        selectedSort={sortOrder}
        onSortChange={(value) => {
          setSortOrder(value);
          resetToFirstPage();
        }}
        showViewSwitcher={false}
        showFilters={false}
      />

      {selectedIds.length > 0 && (
        <div className={styles.selectionBar} role="status">
          <span>{selectedIds.length} selected</span>
          <Button variant="secondary" onClick={() => setShowRemove(true)}>
            <UserMinus size={16} />
            Remove from {noun}
          </Button>
          <button type="button" className={styles.linkButton} onClick={() => setSelected({})}>
            Clear selection
          </button>
        </div>
      )}

      {members.isError ? (
        <ErrorState title="Couldn't load employees" onRetry={() => members.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={members.employees}
          isLoading={members.isLoading}
          pagination={pagination}
          onPaginationChange={setPagination}
          manualPagination
          pageCount={members.pageCount}
          rowIdField="id"
          onRowClick={(emp) => navigate(`/employee/profile/${emp.id}`)}
          emptyMessage={
            debouncedSearch ? (
              <div className={styles.empty}>
                <p>No employees match “{debouncedSearch}”.</p>
                <Button variant="secondary" onClick={() => setSearchQuery('')}>
                  Clear search
                </Button>
              </div>
            ) : (
              <div className={styles.empty}>
                <p>No employees in this {noun} yet.</p>
                {hasEditAccess && !isInactive && (
                  <Button variant="primary" onClick={() => setIsAddOpen(true)}>
                    <Plus size={16} />
                    Add employees
                  </Button>
                )}
              </div>
            )
          }
        />
      )}

      <WarningModal
        isOpen={showRemove}
        onClose={() => setShowRemove(false)}
        title={`Remove ${selectedIds.length} ${selectedIds.length === 1 ? 'employee' : 'employees'} from ${name}?`}
        description={`They stay in the company but will have no ${noun} until you add them to one.`}
        actionLabel="Remove"
        isActionLoading={isRemoving}
        onAction={() => {
          if (selectedIds.length === 0) return;
          unmapUsers(
            {
              userIds: selectedIds,
              unmapDepartment: isDepartment,
              unmapDesignation: config.memberFilter === 'designationId',
            },
            {
              onSuccess: () => {
                setSelected({});
                setShowRemove(false);
              },
            },
          );
        }}
      />

      <AddEmployeeModal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        targetName={name}
        departmentId={isDepartment ? id : undefined}
        designationId={isDepartment ? undefined : id}
      />
    </div>
  );
};
