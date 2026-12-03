import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { searchGlobal } from '../api/search';

import type { SearchResponse } from '../types/search.types';

export const useSearch = (query: string, moduleFilter?: string) => {
  const trimmed = query.trim();
  return useQuery<SearchResponse, Error>({
    queryKey: ['search', trimmed, moduleFilter || 'all'],
    queryFn: ({ signal }) => searchGlobal(trimmed, signal, moduleFilter || undefined),
    enabled: trimmed.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
};
