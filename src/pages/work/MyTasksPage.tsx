import { useWorkProjects } from '../../features/work/hooks/useWorkProjects';
import { MyWorkList } from '../../features/work/components/home/MyWorkList';
import styles from '../../features/work/components/home/WorkHome.module.scss';

/** Everything assigned to the signed-in person, across projects, grouped by due date. */
export const MyTasksPage = () => {
  const { data: projects = [] } = useWorkProjects();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>My tasks</h1>
          <p className={styles.subtitle}>Open work assigned to you, soonest first.</p>
        </div>
      </header>
      <MyWorkList projects={projects} />
    </div>
  );
};

export default MyTasksPage;
