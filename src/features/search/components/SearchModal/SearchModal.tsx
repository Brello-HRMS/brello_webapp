import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

import { useDebounce } from '../../../../hooks/useDebounce';
import { useSearch } from '../../hooks/useSearch';
import {
  useClearRecentSearches,
  useDeleteRecentSearch,
  useRecentSearches,
  useSaveRecentSearch,
} from '../../hooks/useRecentSearches';
import { useSearchStore } from '../../store/search.store';
import { SearchInput } from '../SearchInput/SearchInput';
import { SearchResults } from '../SearchResults/SearchResults';
import { RecentSearches } from '../RecentSearches/RecentSearches';
import { normalizeSearchRoute } from '../../utils/route';
import { askAssistant } from '../../../assistant/askAssistant';

import styles from './SearchModal.module.scss';

import type { SearchResultItem, RecentSearchItem } from '../../types/search.types';

export const SearchModal: React.FC = () => {
  const isOpen = useSearchStore((s) => s.isOpen);
  const closeModal = useSearchStore((s) => s.closeModal);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setQuery('');
      setModuleFilter('');
      setSelectedIndex(0);
    }
  }

  const debouncedQuery = useDebounce(query, 180);
  const trimmedDebouncedQuery = debouncedQuery.trim();
  const [prevDebouncedQuery, setPrevDebouncedQuery] = useState(debouncedQuery);
  const [cachedModulesState, setCachedModulesState] = useState<{
    query: string;
    keys: string[];
  }>({ query: '', keys: [] });

  if (debouncedQuery !== prevDebouncedQuery) {
    setPrevDebouncedQuery(debouncedQuery);
    setSelectedIndex(0);
  }

  if (trimmedDebouncedQuery !== cachedModulesState.query) {
    setCachedModulesState({ query: trimmedDebouncedQuery, keys: [] });
  }

  const hasQuery = trimmedDebouncedQuery.length > 0;

  const {
    data: searchData,
    isFetching,
    isError: isSearchError,
  } = useSearch(debouncedQuery, moduleFilter);
  const { data: recentItems, isError: isRecentError } = useRecentSearches(isOpen && !hasQuery);
  const { mutate: saveRecent } = useSaveRecentSearch();
  const { mutate: deleteRecent } = useDeleteRecentSearch();
  const { mutate: clearRecent } = useClearRecentSearches();

  const results = useMemo(() => searchData?.data.results ?? [], [searchData?.data.results]);
  const recents = useMemo(() => recentItems?.data ?? [], [recentItems?.data]);

  if (!moduleFilter && hasQuery && searchData?.data.results) {
    const nextKeys = Array.from(new Set(searchData.data.results.map((r) => r.module_key)));
    if (
      nextKeys.length > 0 &&
      (nextKeys.length !== cachedModulesState.keys.length ||
        nextKeys.some((key, idx) => key !== cachedModulesState.keys[idx]))
    ) {
      setCachedModulesState({ query: trimmedDebouncedQuery, keys: nextKeys });
    }
  }

  const activeRecentIndex = recents.length > 0 ? Math.min(selectedIndex, recents.length - 1) : -1;
  const activeResultIndex = results.length > 0 ? Math.min(selectedIndex, results.length - 1) : -1;

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  const navigateTo = useCallback(
    (route: string, item?: SearchResultItem) => {
      const normalized = normalizeSearchRoute(route);
      if (!normalized) return;
      if (item) {
        saveRecent({
          query: trimmedDebouncedQuery || undefined,
          entity_id: item.entity_id,
          entity_type: item.entity_type,
          title: item.title,
          route: normalized,
        });
      }
      closeModal();
      navigate(normalized);
    },
    [closeModal, navigate, saveRecent, trimmedDebouncedQuery],
  );

  const handleSelectResult = useCallback(
    (item: SearchResultItem) => navigateTo(item.route, item),
    [navigateTo],
  );

  const handleSelectModule = useCallback(
    (route: string) => {
      const normalized = normalizeSearchRoute(route);
      if (!normalized) return;
      closeModal();
      navigate(normalized);
    },
    [closeModal, navigate],
  );

  const handleSelectRecent = useCallback(
    (item: RecentSearchItem) => {
      if (item.route && normalizeSearchRoute(item.route)) {
        navigateTo(item.route);
      } else if (item.query) {
        setQuery(item.query);
        setModuleFilter('');
        setSelectedIndex(0);
      }
    },
    [navigateTo],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
        return;
      }

      if (!hasQuery) {
        if (recents.length === 0) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, recents.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
        } else if (
          e.key === 'Enter' &&
          !(e.target instanceof HTMLButtonElement) &&
          activeRecentIndex >= 0 &&
          recents[activeRecentIndex]
        ) {
          e.preventDefault();
          handleSelectRecent(recents[activeRecentIndex]);
        }
        return;
      }

      if (results.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (
        e.key === 'Enter' &&
        !(e.target instanceof HTMLButtonElement) &&
        activeResultIndex >= 0 &&
        results[activeResultIndex]
      ) {
        e.preventDefault();
        handleSelectResult(results[activeResultIndex]);
      }
    },
    [
      activeRecentIndex,
      activeResultIndex,
      closeModal,
      hasQuery,
      recents,
      results,
      handleSelectRecent,
      handleSelectResult,
    ],
  );

  if (!isOpen) return null;

  return (
    <div
      className={styles.overlay}
      onClick={closeModal}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            if (!v.trim()) setModuleFilter('');
          }}
          onClear={() => {
            setQuery('');
            setModuleFilter('');
            setSelectedIndex(0);
          }}
          inputRef={inputRef}
        />

        {isFetching && <div className={styles.loadingBar} />}

        <div className={styles.body}>
          {hasQuery ? (
            isSearchError && !searchData ? (
              <div className={styles.emptyState} role="alert">
                <span>Couldn&apos;t load results. Try again.</span>
              </div>
            ) : (
              searchData && (
                <SearchResults
                  data={searchData}
                  query={debouncedQuery}
                  selectedIndex={activeResultIndex}
                  activeModuleFilter={moduleFilter}
                  availableModuleKeys={cachedModulesState.keys}
                  onModuleFilterChange={(modKey) => {
                    setModuleFilter(modKey);
                    setSelectedIndex(0);
                  }}
                  onSelect={handleSelectResult}
                  onModuleClick={handleSelectModule}
                />
              )
            )
          ) : isRecentError && !recentItems ? (
            <div className={styles.emptyState} role="alert">
              <span>Couldn&apos;t load recent searches.</span>
            </div>
          ) : (
            <RecentSearches
              items={recents}
              selectedIndex={activeRecentIndex}
              onSelect={handleSelectRecent}
              onDelete={(id) => deleteRecent(id)}
              onClearAll={() => clearRecent()}
            />
          )}
        </div>

        {query.trim() && (
          <button
            type="button"
            className={styles.askAi}
            onClick={() => {
              const text = query.trim();
              closeModal();
              askAssistant(text);
            }}
          >
            <Sparkles size={16} className={styles.askAiIcon} />
            <span>
              Ask Brello AI: <strong>&ldquo;{query.trim()}&rdquo;</strong>
            </span>
          </button>
        )}

        <div className={styles.footer}>
          <span className={styles.hint}>
            <kbd>↑↓</kbd> navigate &nbsp;·&nbsp; <kbd>↵</kbd> open &nbsp;·&nbsp; <kbd>Esc</kbd>{' '}
            close &nbsp;·&nbsp; <kbd>⌘ /</kbd> toggle
          </span>
        </div>
      </div>
    </div>
  );
};
