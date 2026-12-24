import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useParams } from 'react-router-dom';

import { findWorkTaskByKey } from '../../api/workApi';
import { workKeys } from '../../api/workQueryKeys';
import { WorkSkeleton } from '../shared/WorkStates';

import styles from './WorkTaskByKey.module.scss';

/** /work/browse/WEB-12 → the task's project, with the task open. */
export const WorkTaskByKey = () => {
  const { taskKey = '' } = useParams();
  const key = taskKey.trim().toUpperCase();
  const { data, isError } = useQuery({
    queryKey: workKeys.taskByKey(key),
    queryFn: () => findWorkTaskByKey(key),
    retry: false,
  });

  if (data) {
    return <Navigate to={`/work/${data.project_id}?task=${data.id}`} replace />;
  }
  if (isError) {
    return (
      <div className={styles.notFound} role="alert">
        <h1 className={styles.title}>{key} wasn&apos;t found</h1>
        <p className={styles.hint}>
          It may have been deleted, or you don&apos;t have access to its project.
        </p>
        <Link to="/work" className={styles.link}>
          Go to Work
        </Link>
      </div>
    );
  }
  return <WorkSkeleton variant="board" />;
};

export default WorkTaskByKey;
