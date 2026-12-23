import React, { useMemo } from 'react';

import { LetterBlocks } from '../LetterBlocks/LetterBlocks';

import styles from './TemplateLivePreview.module.scss';

import type { LetterBlock } from '../../types/letterTypes';

interface TemplateLivePreviewProps {
  heading?: string;
  /** The body in print order. */
  blocks: LetterBlock[];
  includeSalaryTable?: boolean;
}

// Client-side sample data used purely for instant, no-network preview feedback
// while a template is being authored. Mirrors (conceptually) the backend's
// SAMPLE_VALUES constant used by POST /letter-management/templates/:id/preview,
// but this component never calls that endpoint — it is a local approximation so
// authors get live feedback as they type.
const SAMPLE_VALUES: Record<string, string> = {
  employee_name: 'John Doe',
  designation: 'Software Engineer',
  department: 'Engineering',
  organization_name: 'Acme Pvt Ltd',
  today_date: new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }),
  doj: '01 Jan 2026',
  ctc: '7,20,000',
  signatory_name: 'Sarah Thomas',
  signatory_designation: 'HR Manager',
};

const substitute = (text: string): string =>
  text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => SAMPLE_VALUES[key] ?? '');

const SAMPLE_SALARY_ROWS = [
  { component_name: 'Basic', amount: '25,000' },
  { component_name: 'HRA', amount: '15,000' },
];
const SAMPLE_SALARY_TOTAL = '4,80,000';

export const TemplateLivePreview: React.FC<TemplateLivePreviewProps> = ({
  heading,
  blocks,
  includeSalaryTable,
}) => {
  const renderedHeading = useMemo(() => (heading ? substitute(heading) : ''), [heading]);
  const renderedBlocks = useMemo(
    () => blocks.map((b) => ({ type: b.type, text: substitute(b.text) })),
    [blocks],
  );

  const isEmpty = !renderedHeading && renderedBlocks.every((b) => !b.text.trim());

  return (
    <div className={styles.container}>
      <div className={styles.documentPanel}>
        {isEmpty ? (
          <div className={styles.emptyState}>
            Start writing the heading or a paragraph to see a live preview here.
          </div>
        ) : (
          <>
            {renderedHeading && <h2 className={styles.heading}>{renderedHeading}</h2>}

            <LetterBlocks
              blocks={renderedBlocks.filter((b) => b.type === 'paragraph' || b.text.trim())}
              paragraphClassName={styles.paragraph}
              listClassName={styles.bulletList}
            />

            {includeSalaryTable && (
              <table className={styles.salaryTable}>
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_SALARY_ROWS.map((row) => (
                    <tr key={row.component_name}>
                      <td>{row.component_name}</td>
                      <td>₹{row.amount}</td>
                    </tr>
                  ))}
                  <tr className={styles.totalRow}>
                    <td>Total</td>
                    <td>₹{SAMPLE_SALARY_TOTAL}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
};
