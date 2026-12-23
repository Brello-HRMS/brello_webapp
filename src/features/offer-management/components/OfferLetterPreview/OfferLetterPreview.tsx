import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';

import { groupBlocks, modelBlocks } from '../../../letter-management/utils/letterBlocks';

import styles from './OfferLetterPreview.module.scss';

import type { RenderModel } from '../../../letter-management/types/letterTypes';

const TOKEN_SPLIT = /(\{\{\w+\}\})/g;

/** Highlights placeholders the offer doesn't fill, so they're caught before sending. */
const withMarkedPlaceholders = (text: string) =>
  text.split(TOKEN_SPLIT).map((part, i) =>
    /^\{\{\w+\}\}$/.test(part) ? (
      <mark key={i} className={styles.unfilled} title="Not filled for offers — prints blank">
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );

const formatAmount = (amount: number | string) => `₹${Number(amount).toLocaleString('en-IN')}`;

interface Props {
  model?: RenderModel | null;
  /** When the offer has its own edited text, that's what the candidate gets. */
  customHtml?: string | null;
}

/** The offer letter as the candidate will read it, on a paper-like sheet. */
export const OfferLetterPreview = ({ model, customHtml }: Props) => {
  const safeHtml = useMemo(
    () => (customHtml ? DOMPurify.sanitize(customHtml) : null),
    [customHtml],
  );

  if (safeHtml) {
    return (
      <article
        className={`${styles.sheet} ${styles.richText}`}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  if (!model) return null;

  return (
    <article className={styles.sheet}>
      {model.heading && <h2 className={styles.heading}>{withMarkedPlaceholders(model.heading)}</h2>}
      {groupBlocks(modelBlocks(model)).map((group) =>
        group.kind === 'paragraph' ? (
          group.text.trim() ? (
            <p key={group.index} className={styles.paragraph}>
              {withMarkedPlaceholders(group.text)}
            </p>
          ) : null
        ) : (
          <ul key={group.index} className={styles.bullets}>
            {group.items.map((item, index) => (
              <li key={index}>{withMarkedPlaceholders(item)}</li>
            ))}
          </ul>
        ),
      )}
      {model.salaryTable && (
        <table className={styles.salaryTable}>
          <thead>
            <tr>
              <th>Component</th>
              <th className={styles.right}>Annual</th>
            </tr>
          </thead>
          <tbody>
            {model.salaryTable.components.map((row) => (
              <tr key={row.component_name}>
                <td>{row.component_name}</td>
                <td className={styles.right}>{formatAmount(row.amount)}</td>
              </tr>
            ))}
            <tr className={styles.totalRow}>
              <td>Total CTC</td>
              <td className={styles.right}>{formatAmount(model.salaryTable.total)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {model.signatory && (
        <div className={styles.signatory}>
          <p>{model.signatory.name}</p>
          <p className={styles.muted}>{model.signatory.designation}</p>
        </div>
      )}
    </article>
  );
};
