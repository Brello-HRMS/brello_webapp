import {
  Briefcase,
  Building2,
  CalendarDays,
  FileText,
  Layers,
  Megaphone,
  Receipt,
  Shield,
  User,
} from 'lucide-react';
import React, { useEffect, useRef } from 'react';

import styles from './SearchItem.module.scss';

import type { SearchResultItem } from '../../types/search.types';

interface SearchItemProps {
  item: SearchResultItem;
  isSelected: boolean;
  query?: string;
  onClick: (item: SearchResultItem) => void;
}

function highlightMatch(text: string, query?: string): React.ReactNode {
  const trimmed = query?.trim();
  if (!trimmed || !text) return text;

  const escapedPhrase = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const phraseRegex = new RegExp(`(${escapedPhrase})`, 'ig');
  if (phraseRegex.test(text)) {
    const parts = text.split(new RegExp(`(${escapedPhrase})`, 'ig'));
    const lowerQuery = trimmed.toLowerCase();
    return parts.map((part, idx) =>
      part.toLowerCase() === lowerQuery ? (
        <mark key={idx} className={styles.highlight}>
          {part}
        </mark>
      ) : (
        part
      ),
    );
  }

  const tokens = Array.from(
    new Set(
      trimmed
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ),
  ).slice(0, 6);
  if (tokens.length <= 1) return text;

  const tokenSet = new Set(tokens.map((t) => t.toLowerCase()));
  const escapedTokens = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const tokenRegex = new RegExp(`(${escapedTokens.join('|')})`, 'ig');
  const parts = text.split(tokenRegex);
  if (parts.length === 1) return text;

  return parts.map((part, idx) =>
    tokenSet.has(part.toLowerCase()) ? (
      <mark key={idx} className={styles.highlight}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

const ENTITY_ICONS: Record<string, React.ReactNode> = {
  employee: <User size={16} />,
  department: <Building2 size={16} />,
  designation: <Briefcase size={16} />,
  client: <Building2 size={16} />,
  project: <Layers size={16} />,
  announcement: <Megaphone size={16} />,
  company_policy: <FileText size={16} />,
  role: <Shield size={16} />,
  holiday: <CalendarDays size={16} />,
  reimbursement: <Receipt size={16} />,
};

export const SearchItem: React.FC<SearchItemProps> = ({ item, isSelected, query, onClick }) => {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isSelected && typeof buttonRef.current?.scrollIntoView === 'function') {
      buttonRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [isSelected]);

  return (
    <button
      ref={buttonRef}
      className={`${styles.item} ${isSelected ? styles.selected : ''}`}
      onClick={() => onClick(item)}
      role="option"
      aria-selected={isSelected}
    >
      <span className={styles.iconWrapper}>
        {ENTITY_ICONS[item.entity_type] ?? <User size={16} />}
      </span>
      <span className={styles.content}>
        <span className={styles.title}>{highlightMatch(item.title, query)}</span>
        {item.subtitle && (
          <span className={styles.subtitle}>{highlightMatch(item.subtitle, query)}</span>
        )}
      </span>
      <span className={styles.type}>{item.entity_type.replace('_', ' ')}</span>
    </button>
  );
};
