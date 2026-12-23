import styles from './approvalColumns.module.scss';

export const Person = ({ name, sub }: { name: string; sub?: string | null }) => (
  <div className={styles.person}>
    <span className={styles.primary}>{name || 'Unknown employee'}</span>
    {sub && <span className={styles.secondary}>{sub}</span>}
  </div>
);

export const Clip = ({ text }: { text?: string | null }) =>
  text ? (
    <span className={styles.clip} title={text}>
      {text}
    </span>
  ) : (
    <span className={styles.muted}>—</span>
  );
