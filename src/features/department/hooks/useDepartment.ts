import { useQuery } from '@tanstack/react-query';

import { getDepartmentById } from '../api/department';

/** One department, fetched by id (the detail page must not depend on the list's first page). */
export const useDepartment = (id: string | undefined) =>
  useQuery({
    queryKey: ['departments', 'detail', id],
    queryFn: () => getDepartmentById(id!),
    enabled: !!id,
    select: (res) => res.data,
  });
