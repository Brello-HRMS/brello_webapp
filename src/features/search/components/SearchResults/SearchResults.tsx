import React from 'react';

import { SearchItem } from '../SearchItem/SearchItem';

import styles from './SearchResults.module.scss';

import type { SearchResponse, SearchResultItem } from '../../types/search.types';

interface SearchResultsProps {
  data: SearchResponse;
  query?: string;
  selectedIndex: number;
  activeModuleFilter?: string;
  availableModuleKeys?: string[];
  onModuleFilterChange?: (moduleKey: string) => void;
  onSelect: (item: SearchResultItem) => void;
  onModuleClick: (route: string) => void;
}

const MODULE_LABELS: Record<string, string> = {
  employees: 'Employees',
  departments: 'Departments',
  designations: 'Designations',
  clients: 'Clients',
  projects: 'Projects',
  announcements: 'Announcements',
  company_policies: 'Policies',
  roles: 'Roles',
  holidays: 'Holidays',
  reimbursements: 'Reimbursements',
};

export const SearchResults: React.FC<SearchResultsProps> = ({
  data,
  query,
  selectedIndex,
  activeModuleFilter = '',
  availableModuleKeys,
  onModuleFilterChange,
  onSelect,
  onModuleClick,
}) => {
  const { modules, results } = data.data;
  const distinctModuleKeys = Array.from(
    new Set([
      ...(availableModuleKeys ?? []),
      ...results.map((r) => r.module_key),
      ...(activeModuleFilter ? [activeModuleFilter] : []),
    ]),
  );
  const showFilters =
    Boolean(onModuleFilterChange) && (distinctModuleKeys.length > 1 || Boolean(activeModuleFilter));

  if (results.length === 0 && modules.length === 0 && !showFilters) {
    return (
      <div className={styles.empty}>
        <span>No results found</span>
      </div>
    );
  }

  return (
    <div className={styles.container} role="listbox">
      {modules.length > 0 && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Quick Jump</span>
          <div className={styles.moduleChips}>
            {modules.map((mod) => (
              <button
                key={mod.route}
                type="button"
                className={styles.moduleChip}
                onClick={() => onModuleClick(mod.route)}
              >
                {mod.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showFilters && onModuleFilterChange && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Filter by Type</span>
          <div className={styles.filterRow}>
            <button
              type="button"
              className={`${styles.moduleChip} ${!activeModuleFilter ? styles.activeFilter : ''}`}
              onClick={() => onModuleFilterChange('')}
            >
              All
            </button>
            {distinctModuleKeys.map((key) => (
              <button
                key={key}
                type="button"
                className={`${styles.moduleChip} ${activeModuleFilter === key ? styles.activeFilter : ''}`}
                onClick={() => onModuleFilterChange(activeModuleFilter === key ? '' : key)}
              >
                {MODULE_LABELS[key] ?? key}
              </button>
            ))}
          </div>
        </div>
      )}

      {results.length > 0 ? (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Results</span>
          {results.map((item, index) => (
            <SearchItem
              key={item.id}
              item={item}
              query={query}
              isSelected={index === selectedIndex}
              onClick={onSelect}
            />
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <span>
            {activeModuleFilter
              ? `No results found in ${MODULE_LABELS[activeModuleFilter] ?? activeModuleFilter}`
              : 'No matching records'}
          </span>
        </div>
      )}
    </div>
  );
};
