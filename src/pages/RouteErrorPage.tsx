import { useEffect } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

import { reportError } from '../utils/errorReporter';

import styles from './ForbiddenPage.module.scss';

/** Shown when a page crashes. Reports the error and offers a reload. */
const RouteErrorPage = () => {
  const error = useRouteError();

  useEffect(() => {
    if (!isRouteErrorResponse(error)) reportError(error);
  }, [error]);

  return (
    <div className={styles.container} role="alert">
      <div className={styles.content}>
        <div className={styles.iconWrapper}>
          <AlertTriangle size={32} />
        </div>
        <h2 className={styles.title}>Something went wrong</h2>
        <p className={styles.description}>
          This page hit an unexpected error and our team has been told. Reload to try again.
        </p>
        <div className={styles.actions}>
          <button className={styles.backButton} onClick={() => window.location.reload()}>
            <RotateCw size={16} />
            Reload page
          </button>
        </div>
      </div>
    </div>
  );
};

export default RouteErrorPage;
