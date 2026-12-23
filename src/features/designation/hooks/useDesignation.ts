import { useQuery } from '@tanstack/react-query';

import { getDesignationById } from '../api/designation';

/** One designation, fetched by id (the detail page must not depend on the list). */
export const useDesignation = (id: string | undefined) =>
  useQuery({
    queryKey: ['designations', 'detail', id],
    queryFn: () => getDesignationById(id!),
    enabled: !!id,
    select: (res) => res.data,
  });
