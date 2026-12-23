import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import styles from './ForbiddenPage.module.scss';

/** Shown for any URL that doesn't match a page. */
const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.iconWrapper}>
          <Compass size={32} />
        </div>
        <h1 className={styles.code}>404</h1>
        <h2 className={styles.title}>Page not found</h2>
        <p className={styles.description}>
          This page doesn't exist or has moved. Check the address, or head back to your dashboard.
        </p>
        <div className={styles.actions}>
          <button className={styles.backButton} onClick={() => navigate(-1)}>
            <ArrowLeft size={16} />
            Go back
          </button>
          <button className={styles.backButton} onClick={() => navigate('/dashboard')}>
            <Home size={16} />
            Go to dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
