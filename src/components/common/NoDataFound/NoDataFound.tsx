import React from 'react';
import { Inbox, Plus } from 'lucide-react';

import { AnimatedIcon } from '../AnimatedIcon/AnimatedIcon';

import styles from './NoDataFound.module.scss';

export interface NoDataFoundProps {
  title: string;
  description: string;
  buttonText?: string;
  onButtonClick?: () => void;
  noDataImage?: string;
  noDataImageAlt?: string;
  showButtonIcon?: boolean;
}

export const NoDataFound: React.FC<NoDataFoundProps> = ({
  title,
  description,
  buttonText,
  onButtonClick,
  noDataImage,
  noDataImageAlt,
  showButtonIcon = true,
}) => {
  return (
    <div className={styles.container}>
      {!noDataImage && (
        <AnimatedIcon motion="float" badge className={styles.fallbackIcon}>
          <Inbox size={22} />
        </AnimatedIcon>
      )}
      {noDataImage && (
        <div className={styles.imageWrapper}>
          <img src={noDataImage} alt={noDataImageAlt} className={styles.image} />
        </div>
      )}
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.description}>{description}</p>
      {buttonText && onButtonClick && (
        <button className={styles.actionButton} onClick={onButtonClick}>
          {showButtonIcon && <Plus size={20} className={styles.buttonIcon} />}
          <span>{buttonText}</span>
        </button>
      )}
    </div>
  );
};
