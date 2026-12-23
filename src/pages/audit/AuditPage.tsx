import React, { useState, useMemo, useCallback } from 'react';
import { X } from 'lucide-react';
import { z } from 'zod';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { Button, DataTable, ErrorState } from '../../components/common';
import { useDebounce } from '../../hooks/useDebounce';
import { Select, type SelectOption } from '../../components/common/Select/Select';
import { Input } from '../../components/ui/Input/Input';
import { DatePicker } from '../../components/ui/DatePicker/DatePicker';
import { useAuditLogs } from '../../features/audit/hooks/useAuditLogs';
import { useAuditFilterOptions } from '../../features/audit/hooks/useAuditLogStats';
import { auditColumns } from '../../features/audit/columns/auditColumns';
import { AuditDetailDrawer } from '../../features/audit/components/AuditDetailDrawer';

import styles from './AuditPage.module.css';

import type { AuditLog } from '../../features/audit/types/audit.types';
import type { AuditLogModule } from '../../features/audit/enums/audit-log-module.enum';
import type { AuditAction } from '../../features/audit/enums/audit-action.enum';

const auditDateRangeSchema = z
  .object({
    dateFrom: z.string(),
    dateTo: z.string(),
  })
  .refine((d) => !d.dateFrom || !d.dateTo || d.dateFrom <= d.dateTo, {
    message: '"From" date must be on or before "To" date',
  });

const toLabel = (value: string) => {
  const text = value.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const AuditPage: React.FC = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 20 });
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const resetPage = useCallback(() => setPagination((p) => ({ ...p, pageIndex: 0 })), []);

  const handleDateChange = useCallback(
    (which: 'from' | 'to', value: string) => {
      const nextFrom = which === 'from' ? value : dateFrom;
      const nextTo = which === 'to' ? value : dateTo;
      const parsed = auditDateRangeSchema.safeParse({ dateFrom: nextFrom, dateTo: nextTo });
      if (!parsed.success) {
        showToast(parsed.error.issues[0]?.message || 'Invalid date range', 'error');
        return;
      }
      if (which === 'from') setDateFrom(value);
      else setDateTo(value);
      resetPage();
    },
    [dateFrom, dateTo, resetPage],
  );

  const queryParams = useMemo(
    () => ({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      ...(moduleFilter ? { module: moduleFilter as AuditLogModule } : {}),
      ...(actionFilter ? { action: actionFilter as AuditAction } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
      ...(dateTo ? { date_to: dateTo } : {}),
    }),
    [pagination, moduleFilter, actionFilter, debouncedSearch, dateFrom, dateTo],
  );

  const { items, isLoading, error, refetch, pagination: meta } = useAuditLogs(queryParams);
  const { data: filterOptions } = useAuditFilterOptions();

  const moduleOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All modules' },
      ...(filterOptions?.modules ?? []).map((m) => ({ value: m, label: toLabel(m) })),
    ],
    [filterOptions],
  );

  const actionOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All actions' },
      ...(filterOptions?.actions ?? []).map((a) => ({ value: a, label: toLabel(a) })),
    ],
    [filterOptions],
  );

  const handleView = useCallback((log: AuditLog) => setSelectedLog(log), []);
  const columns = useMemo(() => auditColumns(), []);
  const hasFilters = !!(moduleFilter || actionFilter || search || dateFrom || dateTo);

  const clearFilters = useCallback(() => {
    setModuleFilter('');
    setActionFilter('');
    setSearch('');
    setDateFrom('');
    setDateTo('');
    resetPage();
  }, [resetPage]);
  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;

  const handleFilter = useCallback(
    (setter: (v: string) => void) => (v: string | number) => {
      setter(String(v));
      resetPage();
    },
    [resetPage],
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Audit log"
        subtitle="Who changed what, and when, across your organisation."
      />

      <div className={styles.filtersRow}>
        <div className={styles.filterSearch}>
          <Input
            placeholder="Search by person or record…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
          />
        </div>
        <div className={styles.filterSelect}>
          <Select
            options={moduleOptions}
            value={moduleFilter}
            onChange={handleFilter(setModuleFilter)}
            placeholder="All modules"
          />
        </div>
        <div className={styles.filterSelect}>
          <Select
            options={actionOptions}
            value={actionFilter}
            onChange={handleFilter(setActionFilter)}
            placeholder="All actions"
          />
        </div>
        <div className={styles.filterDate}>
          <DatePicker
            placeholder="From date"
            value={dateFrom}
            onChange={(v) => handleDateChange('from', v)}
          />
        </div>
        <div className={styles.filterDate}>
          <DatePicker
            placeholder="To date"
            value={dateTo}
            onChange={(v) => handleDateChange('to', v)}
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            <X size={16} /> Clear filters
          </Button>
        )}
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load the audit log"
          description="Check your filters and try again."
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          rowIdField="id"
          pagination={pagination}
          onPaginationChange={setPagination}
          pageCount={pageCount}
          manualPagination
          isLoading={isLoading}
          onRowClick={handleView}
          emptyMessage={
            hasFilters ? (
              <span>
                No activity matches these filters.{' '}
                <button type="button" className={styles.linkButton} onClick={clearFilters}>
                  Clear filters
                </button>
              </span>
            ) : (
              'No activity recorded yet.'
            )
          }
        />
      )}

      <AuditDetailDrawer log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
};

export default AuditPage;
