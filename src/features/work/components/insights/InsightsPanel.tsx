import { useState, type ReactNode } from 'react';

import styles from './Insights.module.scss';

interface InsightsPanelProps {
  title: string;
  description?: ReactNode;
  /** When provided, the panel offers a "Table" toggle that swaps the chart for this table */
  table?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}

export const InsightsPanel = ({
  title,
  description,
  table,
  children,
  wide,
}: InsightsPanelProps) => {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={wide ? `${styles.panel} ${styles.panelWide}` : styles.panel}>
      <header className={styles.panelHeader}>
        <div>
          <h3 className={styles.panelTitle}>{title}</h3>
          {description && <p className={styles.panelDescription}>{description}</p>}
        </div>
        {table && (
          <button
            type="button"
            className={styles.tableToggle}
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
          >
            {showTable ? 'Chart' : 'Table'}
          </button>
        )}
      </header>
      <div className={styles.panelBody}>{showTable && table ? table : children}</div>
    </section>
  );
};

interface DataTableProps {
  caption: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

/** Plain accessible table used as the chart's table view */
export const ChartDataTable = ({ caption, headers, rows }: DataTableProps) => (
  <table className={styles.dataTable}>
    <caption className={styles.srOnly}>{caption}</caption>
    <thead>
      <tr>
        {headers.map((h) => (
          <th key={h} scope="col">
            {h}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map((row, i) => (
        <tr key={i}>
          {row.map((cell, j) =>
            j === 0 ? (
              <th key={j} scope="row">
                {cell}
              </th>
            ) : (
              <td key={j}>{cell}</td>
            ),
          )}
        </tr>
      ))}
    </tbody>
  </table>
);
