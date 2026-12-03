import { Clock, X } from 'lucide-react';
import React from 'react';

import styles from './RecentSearches.module.scss';

import type { RecentSearchItem } from '../../types/search.types';

interface RecentSearchesProps {
  items: RecentSearchItem[];
  selectedIndex?: number;
  onSelect: (item: RecentSearchItem) => void;
  onDelete?: (id: string) => void;
  onClearAll?: () => void;
}

export const RecentSearches: React.FC<RecentSearchesProps> = ({
  items,
  selectedIndex = -1,
  onSelect,
  onDelete,
  onClearAll,
}) => {
  if (!items || items.length === 0) {
    return (
      <div className={styles.empty}>
        <span>Start typing to search, or check back after visiting a result</span>
      </div>
    );
  }

  return (
    <div className={styles.container} role="listbox">
      <div className={styles.headerRow}>
        <span className={styles.label}>Recent</span>
        {onClearAll && (
          <button type="button" className={styles.clearAllBtn} onClick={onClearAll}>
            Clear all
          </button>
        )}
      </div>
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={`${styles.row} ${idx === selectedIndex ? styles.selected : ''}`}
        >
          <button
            type="button"
            className={styles.item}
            onClick={() => onSelect(item)}
            role="option"
            aria-selected={idx === selectedIndex}
          >
            <Clock size={14} className={styles.clock} />
            <span className={styles.text}>{item.title ?? item.query ?? '—'}</span>
            {item.entity_type && (
              <span className={styles.type}>{item.entity_type.replace('_', ' ')}</span>
            )}
          </button>
          {onDelete && (
            <button
              type="button"
              className={styles.removeBtn}
              aria-label={`Remove ${item.title ?? item.query ?? 'recent search'}`}
              onClick={() => onDelete(item.id)}
            >
              <X size={13} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
