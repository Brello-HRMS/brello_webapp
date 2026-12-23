import React from 'react';
import { Download, Eye, FileCheck2 } from 'lucide-react';

import { IssuedLetterStatusBadge } from '../IssuedLetterStatusBadge/IssuedLetterStatusBadge';

import styles from './MyLetterCard.module.scss';

import type { IssuedLetter } from '../../types/letterTypes';

export interface MyLetterCardProps {
  letter: IssuedLetter;
  onDownload: () => void;
  /** Opens the letter; letters awaiting acknowledgement are acknowledged from there. */
  onPreview: () => void;
}

export const MyLetterCard: React.FC<MyLetterCardProps> = ({ letter, onDownload, onPreview }) => {
  const needsAcknowledgement = letter.delivery_status !== 'ACKNOWLEDGED';

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.iconWrapper}>
          <FileCheck2 size={24} />
        </div>
        <IssuedLetterStatusBadge status={letter.delivery_status} />
      </div>

      <button type="button" className={styles.content} onClick={onPreview}>
        <h3 className={styles.title}>{letter.title}</h3>
        <p className={styles.meta}>
          {letter.letter_number} · {new Date(letter.generated_at).toLocaleDateString()}
        </p>
      </button>

      <div className={styles.footer}>
        {needsAcknowledgement ? (
          <button type="button" className={styles.primaryAction} onClick={onPreview}>
            Read and acknowledge
          </button>
        ) : (
          <span />
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.iconButton} title="View" onClick={onPreview}>
            <Eye size={16} />
          </button>
          <button type="button" className={styles.iconButton} title="Download" onClick={onDownload}>
            <Download size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
