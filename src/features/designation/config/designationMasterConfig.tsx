import { useMemo } from 'react';
import { Briefcase } from 'lucide-react';

import no_designation from '../../../assets/svg/department/no_department_found.svg';
import { ModuleCode } from '../../../enum/modules';
import { SortOrder } from '../../../types/common';
import { getDesignations } from '../api/designation';
import { AddDesignationModal } from '../components/AddDesignationModal/AddDesignationModal';
import { useDesignation } from '../hooks/useDesignation';
import { useDesignations } from '../hooks/useDesignations';
import { useDeleteDesignation } from '../hooks/useDeleteDesignation';
import { useUpdateDesignation } from '../hooks/useUpdateDesignation';
import { DepartmentName } from '../components/DepartmentName/DepartmentName';

import type {
  MasterConfig,
  MasterListQuery,
} from '../../department/components/MasterList/masterListTypes';
import type { Designation } from '../types/designationType';

/** The designations API returns everything at once: sort and page here. */
const sortDesignations = (items: Designation[], q: MasterListQuery) => {
  const live = items.filter((d) => !d.deleted_at);
  const key = q.sortBy as keyof Designation;
  return [...live].sort((a, b) => {
    const cmp = String(a[key] ?? '').localeCompare(String(b[key] ?? ''));
    return q.sortOrder === SortOrder.ASC ? cmp : -cmp;
  });
};

const useDesignationList = (q: MasterListQuery) => {
  const { data, isLoading, isError, refetch } = useDesignations({
    status: q.status,
    search: q.search || undefined,
  });
  const sorted = useMemo(() => sortDesignations(data?.data ?? [], q), [data, q]);
  const start = q.pageIndex * q.pageSize;
  return {
    items: sorted.slice(start, start + q.pageSize),
    total: sorted.length,
    pageCount: Math.ceil(sorted.length / q.pageSize),
    isLoading,
    isError,
    refetch: () => void refetch(),
  };
};

const useDesignationItem = (id: string | undefined) => {
  const { data, isLoading, isError, refetch } = useDesignation(id);
  return { data, isLoading, isError, refetch: () => void refetch() };
};

export const designationMasterConfig: MasterConfig<Designation> = {
  noun: 'designation',
  plural: 'designations',
  basePath: '/organisation/designation',
  moduleCode: ModuleCode.ORG_DESIGNATIONS,
  nameField: 'title',
  memberFilter: 'designationId',
  emptyImage: no_designation,
  getName: (d) => d.title,
  renderIcon: () => <Briefcase size={20} />,
  extraColumns: [
    {
      id: 'department',
      header: 'Department',
      cell: (d) => <DepartmentName id={d.department_id} />,
    },
  ],
  useList: useDesignationList,
  useItem: useDesignationItem,
  fetchAll: async (q) => {
    const res = await getDesignations({ status: q.status, search: q.search || undefined });
    return sortDesignations(res?.data ?? [], q);
  },
  toExportRow: (d) => ({
    Title: d.title,
    Code: d.code,
    Description: d.description ?? '',
    Status: d.status,
  }),
  useUpdate: useUpdateDesignation,
  useDelete: useDeleteDesignation,
  FormModal: AddDesignationModal,
};
