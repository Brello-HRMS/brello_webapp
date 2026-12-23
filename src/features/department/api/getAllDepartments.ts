import { getDepartments } from './department';

import type { Department, GetDepartmentsParams } from '../types/departmentType';

/** Every department matching the filters, fetched 200 at a time (the API's page cap). */
export const getAllDepartments = async (
  params: Omit<GetDepartmentsParams, 'page' | 'limit'> = {},
): Promise<Department[]> => {
  const all: Department[] = [];
  for (let page = 1; ; page += 1) {
    const res = await getDepartments({ ...params, page, limit: 200 });
    const rows = res?.data?.data ?? [];
    all.push(...rows);
    const totalPages = res?.data?.meta?.totalPages ?? 1;
    if (rows.length < 200 || page >= totalPages) return all;
  }
};
