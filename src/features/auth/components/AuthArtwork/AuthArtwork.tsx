import React from 'react';

import styles from './AuthArtwork.module.scss';

/** Decorative product illustration for the sign-in and sign-up side panel. */
export const AuthArtwork: React.FC = () => (
  <svg
    className={styles.art}
    viewBox="0 0 360 260"
    role="img"
    aria-label=""
    focusable="false"
    aria-hidden="true"
  >
    {/* Back card: attendance bars */}
    <g className={styles.cardBack}>
      <rect x="12" y="40" width="176" height="128" rx="16" className={styles.card} />
      <rect x="28" y="56" width="64" height="8" rx="4" className={styles.line} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={32 + i * 24}
          y={150 - [40, 62, 48, 78, 58, 88][i]}
          width="14"
          height={[40, 62, 48, 78, 58, 88][i]}
          rx="4"
          className={styles.bar}
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </g>

    {/* Front card: payslip */}
    <g className={styles.cardFront}>
      <rect x="150" y="96" width="196" height="132" rx="16" className={styles.cardLight} />
      <circle cx="176" cy="124" r="14" className={styles.avatar} />
      <rect x="200" y="114" width="80" height="8" rx="4" className={styles.lineDark} />
      <rect x="200" y="130" width="52" height="6" rx="3" className={styles.lineMuted} />
      <rect x="168" y="160" width="160" height="6" rx="3" className={styles.lineMuted} />
      <rect x="168" y="176" width="124" height="6" rx="3" className={styles.lineMuted} />
      <rect x="168" y="198" width="72" height="16" rx="8" className={styles.pill} />
    </g>

    {/* Floating check */}
    <g className={styles.check}>
      <circle cx="318" cy="70" r="22" className={styles.checkBg} />
      <path
        d="M308 70l7 7 13-14"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={styles.checkMark}
      />
    </g>
  </svg>
);
