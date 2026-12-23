import { useCallback } from 'react';

import { getAllEmployees } from '../api/employee';
import { SortOrder } from '../../../types/common';

import { useEmployees } from './useEmployees';

import type { Employee } from '../types/employeeType';

interface MemberQuery {
  departmentId?: string;
  designationId?: string;
  pageIndex: number;
  pageSize: number;
  /** Already debounced */
  search: string;
  sortOrder: SortOrder | string;
}

/**
 * Members of a department or designation, paged, searched and sorted on the
 * server instead of loading every employee into the browser.
 */
export const useMemberEmployees = ({
  departmentId,
  designationId,
  pageIndex,
  pageSize,
  search,
  sortOrder,
}: MemberQuery) => {
  const filter = { departmentId, designationId };
  const query = useEmployees(
    {
      ...filter,
      page: pageIndex + 1,
      limit: pageSize,
      search: search.trim() || undefined,
      sort_by: 'first_name',
      sort_order: sortOrder,
    },
    { enabled: !!(departmentId || designationId) },
  );

  const meta = query.data?.data?.meta;

  /** Every matching member, fetched only when exporting */
  const fetchAll = useCallback(async (): Promise<Employee[]> => {
    return getAllEmployees({
      departmentId,
      designationId,
      search: search.trim() || undefined,
      sort_by: 'first_name',
      sort_order: sortOrder,
    });
  }, [departmentId, designationId, search, sortOrder]);

  return {
    employees: (query.data?.data?.data ?? []) as Employee[],
    total: meta?.total ?? 0,
    pageCount: meta?.totalPages ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    fetchAll,
  };
};
