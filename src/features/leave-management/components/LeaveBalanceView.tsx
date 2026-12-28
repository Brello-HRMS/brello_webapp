import React, { useState } from 'react';
import { Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

import { DataTable } from '../../../components/common/DataTable/DataTable';
import { Select } from '../../../components/common/Select/Select';
import { Loader } from '../../../components/common/Loader/Loader';
import { ErrorState } from '../../../components/common/ErrorState/ErrorState';
import styles from '../styles/LeaveBalanceView.module.scss';
import { useLeaveBalances, useBulkInitializeBalance } from '../../../hooks/useLeaveBalances';
import { Button } from '../../../components/common/Button/Button';
import { showToast } from '../../ToastFeature/ShowToast';
import { useDepartments } from '../../department/hooks/useDepartments';
import { getYearOptions } from '../../../utils/dateUtils';

import { EmployeeBalanceModal } from './EmployeeBalanceModal';

import type { ColumnDef } from '@tanstack/react-table';
import type { ListBalanceItem } from '../../../api/leaveBalances';

export const LeaveBalanceView: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState<number>(new Date().getFullYear());
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [sort, setSort] = useState<{ sortBy: string; sortOrder: 'ASC' | 'DESC' }>({
    sortBy: 'employee_name',
    sortOrder: 'ASC',
  });

  const [selectedEmployee, setSelectedEmployee] = useState<ListBalanceItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const {
    data: balanceResponse,
    isLoading,
    isError,
    refetch,
  } = useLeaveBalances({
    leave_year: yearFilter,
    department_id: deptFilter === 'all' ? undefined : deptFilter,
    sort_by: sort.sortBy,
    sort_order: sort.sortOrder,
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: searchTerm || undefined,
  });

  const { data: departmentsRes } = useDepartments();
  const bulkInit = useBulkInitializeBalance();

  const deptOptions = [
    { label: 'All Departments', value: 'all' },
    ...(departmentsRes?.data?.data?.map((d) => ({ label: d.name, value: d.id })) || []),
  ];

  const handleSort = (column: string) => {
    setSort((prev) => ({
      sortBy: column,
      sortOrder: prev.sortBy === column && prev.sortOrder === 'ASC' ? 'DESC' : 'ASC',
    }));
  };

  const renderSortIcon = (column: string) => {
    if (sort.sortBy !== column) return <ArrowUpDown size={14} opacity={0.3} />;
    return sort.sortOrder === 'ASC' ? <ArrowUp size={14} /> : <ArrowDown size={14} />;
  };

  const totalItems = balanceResponse?.pagination?.total || 0;

  const years = getYearOptions();

  const data = balanceResponse?.data || [];

  const columns: ColumnDef<ListBalanceItem>[] = [
    {
      header: () => (
        <div className={styles.sortableHeader} onClick={() => handleSort('employee_name')}>
          Employee {renderSortIcon('employee_name')}
        </div>
      ),
      accessorKey: 'employee_name',
      cell: ({ row }) => {
        const item = row.original;

        return (
          <div className={styles.employeeCell}>
            <img
              src={
                item.employee_avatar_url ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(item.employee_name)}&background=random`
              }
              alt={item.employee_name}
              className={styles.avatar}
            />
            <div className={styles.info}>
              <span className={styles.name}>{item.employee_name}</span>
              <span className={styles.id}>
                ID: {item.employee_code || item.employee_id.slice(0, 8)}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: () => (
        <div className={styles.sortableHeader} onClick={() => handleSort('department_name')}>
          Department {renderSortIcon('department_name')}
        </div>
      ),
      accessorKey: 'department_name',
      cell: ({ row }) => row.original.department_name || 'N/A',
    },
    {
      header: () => (
        <div className={styles.sortableHeader} onClick={() => handleSort('total_available')}>
          Available Balance {renderSortIcon('total_available')}
        </div>
      ),
      accessorKey: 'total_available',
      cell: ({ row }) => {
        const item = row.original;
        const available = item.total_available;
        const allocated = item.total_allocated || 1;
        const percentage = (available / allocated) * 100;
        const isHigh = available > 15;

        return (
          <div className={styles.balanceCell}>
            <span className={`${styles.value} ${isHigh ? styles.high : styles.low}`}>
              {`${available.toFixed(1)} / ${item.total_allocated.toFixed(1)}`}
            </span>
            <div className={styles.progressBar}>
              <div
                className={`${styles.progress} ${isHigh ? styles.high : styles.low}`}
                style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
              />
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <div className={styles.viewContainer}>
      <div className={styles.filterSection}>
        <div className={styles.leftFilters}>
          <div className={styles.searchInputWrapper}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search employee name or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className={styles.selectWrapper}>
            <Select
              options={deptOptions}
              value={deptFilter}
              onChange={(val) => setDeptFilter(String(val))}
              placeholder="All Departments"
            />
          </div>
        </div>
        <div className={styles.rightFilters}>
          <div className={styles.selectWrapper}>
            <Select
              options={years}
              value={yearFilter}
              onChange={(val) => setYearFilter(Number(val))}
              placeholder="Select Year"
            />
          </div>
        </div>
      </div>

      <div className={styles.tableCard}>
        {isError ? (
          <ErrorState
            title="Couldn't load leave balances"
            onRetry={() => {
              void refetch();
            }}
          />
        ) : isLoading ? (
          <div className={styles.stateBox}>
            <Loader size="sm" />
          </div>
        ) : (
          <>
            {data.length === 0 && !searchTerm && deptFilter === 'all' && (
              <div className={styles.stateBox}>
                <p>
                  Nobody has a {yearFilter} balance yet. Set them up from your leave types, and new
                  requests will draw from them.
                </p>
                <Button
                  type="button"
                  disabled={bulkInit.isPending}
                  onClick={() =>
                    bulkInit.mutate(
                      { leave_year: yearFilter, scope: 'ORGANIZATION' },
                      {
                        onSuccess: (res) =>
                          showToast(
                            res.initialized_count > 0
                              ? `Set up balances for ${res.initialized_count} employee${res.initialized_count === 1 ? '' : 's'}`
                              : 'Everyone already has a balance',
                            'success',
                          ),
                      },
                    )
                  }
                >
                  {bulkInit.isPending ? 'Setting up…' : 'Set up balances for everyone'}
                </Button>
              </div>
            )}
            <DataTable
              columns={columns}
              data={data}
              onRowClick={(row) => {
                setSelectedEmployee(row);
                setIsModalOpen(true);
              }}
              emptyMessage={
                searchTerm || deptFilter !== 'all'
                  ? 'No employees match these filters.'
                  : 'No leave balances for this year yet.'
              }
              pagination={pagination}
              onPaginationChange={setPagination}
              manualPagination={true}
              pageCount={Math.ceil(totalItems / pagination.pageSize)}
            />
          </>
        )}
      </div>

      <EmployeeBalanceModal
        key={isModalOpen ? (selectedEmployee?.employee_id ?? 'open') : 'closed'}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        employee={selectedEmployee}
      />
    </div>
  );
};
