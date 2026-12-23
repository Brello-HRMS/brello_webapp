import { useDepartments } from '../../../department/hooks/useDepartments';

/** Department name for a designation row, from one cached departments request */
export const DepartmentName = ({ id }: { id: string | null }) => {
  const { data } = useDepartments({ limit: 200 });
  if (!id) return <>—</>;
  return <>{data?.data?.data?.find((d) => d.id === id)?.name ?? '—'}</>;
};
