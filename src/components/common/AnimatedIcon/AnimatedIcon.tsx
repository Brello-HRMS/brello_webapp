import React from 'react';

import styles from './AnimatedIcon.module.scss';

export type IconMotion = 'float' | 'pulse' | 'pop' | 'wiggle';

interface AnimatedIconProps {
  /** An icon element, e.g. <Clock size={18} />. */
  children: React.ReactNode;
  /** float = gentle bob, pulse = soft glow, pop = bounces in once, wiggle = small shake on hover. */
  motion?: IconMotion;
  /** Round tinted badge behind the icon. */
  badge?: boolean;
  /** Seconds to wait before the motion starts, so a row of icons does not move in step. */
  delay?: number;
  className?: string;
}

/** Wraps an icon with a small, calm animation. It stops for people who prefer reduced motion. */
export const AnimatedIcon: React.FC<AnimatedIconProps> = ({
  children,
  motion = 'float',
  badge = false,
  delay = 0,
  className = '',
}) => (
  <span
    className={`${styles.icon} ${styles[motion]} ${badge ? styles.badge : ''} ${className}`}
    style={delay ? { animationDelay: `${delay}s` } : undefined}
    aria-hidden="true"
  >
    {children}
  </span>
);
