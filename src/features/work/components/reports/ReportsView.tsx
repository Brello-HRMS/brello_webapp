import { useSearchParams } from 'react-router-dom';

import { cx } from '../../utils/cx';
import { OverviewView } from '../overview/OverviewView';
import { InsightsView } from '../insights/InsightsView';

import styles from './Reports.module.scss';

type ReportsSection = 'overview' | 'insights';

const SECTIONS: Array<{ id: ReportsSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'insights', label: 'Charts' },
];

/** One "Reports" tab: the project summary and the charts, as two sections. */
export const ReportsView = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const section: ReportsSection =
    searchParams.get('section') === 'insights' ? 'insights' : 'overview';

  const select = (id: ReportsSection) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === 'overview') next.delete('section');
        else next.set('section', id);
        return next;
      },
      { replace: true },
    );

  return (
    <div className={styles.reports}>
      <div className={styles.switcher} role="tablist" aria-label="Report sections">
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            className={cx(styles.option, section === id && styles.optionActive)}
            onClick={() => select(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {section === 'overview' ? <OverviewView /> : <InsightsView />}
    </div>
  );
};

export default ReportsView;
