import React, { useState, useMemo, useCallback } from 'react';
import { PlayCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { employeePayrollColumns } from '../../features/payroll/columns/employeePayrollColumns';
import { useEmployeeList } from '../../features/payroll/hooks/useEmployeePayroll';
import { ListControls } from '../../components/common';
import { useDebounce } from '../../hooks/useDebounce';

import styles from './PayrollEmployeesPage.module.scss';

import type { EmployeeWithSalary } from '../../features/payroll/types/payrollConfigTypes';

const PayrollEmployeesPage: React.FC = () => {
  const navigate = useNavigate();

  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const queryParams = useMemo(() => {
    return {
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearchQuery || undefined,
    };
  }, [pagination, debouncedSearchQuery]);

  const { employees, isLoading, total, error, refetch } = useEmployeeList(queryParams);

  const handleView = useCallback(
    (emp: EmployeeWithSalary) => navigate(`/payroll/listing/${emp.id}`),
    [navigate],
  );

  const columns = useMemo(() => employeePayrollColumns(), []);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Employee salaries"
        subtitle="Each employee's CTC and monthly pay. Click an employee to assign or change their salary."
        actions={
          <Button variant="outline" onClick={() => navigate('/payroll/runs')}>
            <PlayCircle size={15} /> Payroll runs
          </Button>
        }
      />

      <ListControls
        searchPlaceholder="Search employee by name"
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        showFilters={false}
        showSort={false}
        showViewSwitcher={false}
      />

      {error ? (
        <ErrorState title="Couldn't load employee salaries" onRetry={() => void refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={employees}
          rowIdField="id"
          pagination={pagination}
          onPaginationChange={setPagination}
          manualPagination
          pageCount={Math.max(1, Math.ceil(total / pagination.pageSize))}
          onRowClick={handleView}
          isLoading={isLoading}
          emptyMessage={
            debouncedSearchQuery
              ? `No employees match "${debouncedSearchQuery}"`
              : 'No active employees yet. Add employees first, then assign their salaries here.'
          }
        />
      )}
    </div>
  );
};

export default PayrollEmployeesPage;
