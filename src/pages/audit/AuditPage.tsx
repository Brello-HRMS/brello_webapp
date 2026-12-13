import React, { useState, useMemo, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { z } from 'zod';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { DataTable } from '../../components/common/DataTable';
import { Select, type SelectOption } from '../../components/common/Select/Select';
import { Input } from '../../components/ui/Input/Input';
import { DatePicker } from '../../components/ui/DatePicker/DatePicker';
import { useAuditLogs } from '../../features/audit/hooks/useAuditLogs';
import {
  useAuditLogStats,
  useAuditFilterOptions,
} from '../../features/audit/hooks/useAuditLogStats';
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

const AuditPage: React.FC = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 20 });
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [search, setSearch] = useState('');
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
      ...(search ? { search } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
      ...(dateTo ? { date_to: dateTo } : {}),
    }),
    [pagination, moduleFilter, actionFilter, search, dateFrom, dateTo],
  );

  const { items, isLoading, error, pagination: meta } = useAuditLogs(queryParams);
  const { data: stats } = useAuditLogStats(dateFrom, dateTo);
  const { data: filterOptions } = useAuditFilterOptions();

  const moduleOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All Modules' },
      ...(filterOptions?.modules ?? []).map((m) => ({ value: m, label: m.replace(/_/g, ' ') })),
    ],
    [filterOptions],
  );

  const actionOptions: SelectOption[] = useMemo(
    () => [
      { value: '', label: 'All Actions' },
      ...(filterOptions?.actions ?? []).map((a) => ({ value: a, label: a.replace(/_/g, ' ') })),
    ],
    [filterOptions],
  );

  const handleView = useCallback((log: AuditLog) => setSelectedLog(log), []);
  const columns = useMemo(() => auditColumns({ onView: handleView }), [handleView]);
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
        title="Audit Logs"
        subtitle="Track all actions performed by users in your organization."
      />

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statLabel}>Total Events</span>
            <span className={styles.statValue}>{(stats.total ?? 0).toLocaleString()}</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statLabel}>Top Module</span>
            <span className={styles.statValue}>
              {Object.entries(stats.by_module)
                .sort((a, b) => b[1] - a[1])[0]?.[0]
                ?.replace(/_/g, ' ') ?? '—'}
            </span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statLabel}>Creates</span>
            <span className={styles.statValue}>
              {(stats.by_action['CREATE'] ?? 0).toLocaleString()}
            </span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statLabel}>Deletes</span>
            <span className={styles.statValue}>
              {(stats.by_action['DELETE'] ?? 0).toLocaleString()}
            </span>
          </div>
        </div>
      )}

      <div className={styles.filtersRow}>
        <div className={styles.filterSearch}>
          <Input
            placeholder="Search actor, entity…"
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
            placeholder="All Modules"
          />
        </div>
        <div className={styles.filterSelect}>
          <Select
            options={actionOptions}
            value={actionFilter}
            onChange={handleFilter(setActionFilter)}
            placeholder="All Actions"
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
      </div>

      {isLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      ) : error ? (
        <div style={{ padding: '32px', textAlign: 'center', color: '#b91c1c' }}>
          Failed to load audit logs. Please check your filters and try again.
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          rowIdField="id"
          pagination={pagination}
          onPaginationChange={setPagination}
          pageCount={pageCount}
          manualPagination
        />
      )}

      <AuditDetailDrawer log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
};

export default AuditPage;
