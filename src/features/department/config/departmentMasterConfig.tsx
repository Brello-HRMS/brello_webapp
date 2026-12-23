import no_department from '../../../assets/svg/department/no_department_found.svg';
import { ModuleCode } from '../../../enum/modules';
import { getAllDepartments } from '../api/getAllDepartments';
import { AddDepartmentModal } from '../components/AddDepartmentModal/AddDepartmentModal';
import { DepartmentIcon } from '../components/departmentIcons';
import { useDepartment } from '../hooks/useDepartment';
import { useDepartments } from '../hooks/useDepartments';
import { useDeleteDepartment } from '../hooks/useDeleteDepartment';
import { useUpdateDepartment } from '../hooks/useUpdateDepartment';

import type { MasterConfig, MasterListQuery } from '../components/MasterList/masterListTypes';
import type { Department } from '../types/departmentType';

const toParams = (q: MasterListQuery) => ({
  status: q.status,
  sort_by: q.sortBy,
  sort_order: q.sortOrder,
  search: q.search || undefined,
});

const useDepartmentList = (q: MasterListQuery) => {
  const { data, isLoading, isError, refetch } = useDepartments({
    ...toParams(q),
    page: q.pageIndex + 1,
    limit: q.pageSize,
  });
  return {
    items: data?.data?.data ?? [],
    total: data?.data?.meta?.total ?? 0,
    pageCount: data?.data?.meta?.totalPages ?? 0,
    isLoading,
    isError,
    refetch: () => void refetch(),
  };
};

const useDepartmentItem = (id: string | undefined) => {
  const { data, isLoading, isError, refetch } = useDepartment(id);
  return { data, isLoading, isError, refetch: () => void refetch() };
};

export const departmentMasterConfig: MasterConfig<Department> = {
  noun: 'department',
  plural: 'departments',
  basePath: '/organisation/department',
  moduleCode: ModuleCode.ORG_DEPARTMENTS,
  nameField: 'name',
  memberFilter: 'departmentId',
  emptyImage: no_department,
  getName: (d) => d.name,
  renderIcon: (d) => <DepartmentIcon icon={d.icon} />,
  getMemberAvatars: (d) => d.memberAvatars ?? [],
  useList: useDepartmentList,
  useItem: useDepartmentItem,
  fetchAll: (q) => getAllDepartments(toParams(q)),
  toExportRow: (d) => ({
    Name: d.name,
    Code: d.code,
    Description: d.description ?? '',
    Status: d.status,
  }),
  useUpdate: useUpdateDepartment,
  useDelete: useDeleteDepartment,
  FormModal: AddDepartmentModal,
};
