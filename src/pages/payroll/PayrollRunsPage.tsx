import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Calendar, Loader2, Play, Trash2, Users } from 'lucide-react';

import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Modal } from '../../components/common/Modal/Modal';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { PayrollStatusBadge } from '../../features/payroll/components/PayrollStatusBadge/PayrollStatusBadge';
import {
  useCreatePayrollRun,
  useDeletePayrollRun,
  usePayrollRuns,
} from '../../features/payroll/hooks/usePayrollRuns';
import {
  MONTH_OPTIONS,
  formatPayPeriod,
  getLatestRun,
  getNextPayPeriod,
  getRunDisplayStatus,
  type PayrollDisplayStatus,
} from '../../features/payroll/utils/payrollStatus';
import { formatINR } from '../../utils/numberUtils';

import styles from './PayrollRunsPage.module.scss';

import type {
  FinancialMonth,
  PayrollRunStatus,
} from '../../features/payroll/types/payrollConfigTypes';

/** Filters use the shared vocabulary; "Published" and "Paid" are both locked runs on the server. */
const STATUS_FILTERS: {
  label: string;
  value?: PayrollDisplayStatus;
  apiStatus?: PayrollRunStatus;
}[] = [
  { label: 'All' },
  { label: 'Draft', value: 'draft', apiStatus: 'draft' },
  { label: 'Calculated', value: 'calculated', apiStatus: 'completed' },
  { label: 'Published', value: 'published', apiStatus: 'locked' },
  { label: 'Paid', value: 'paid', apiStatus: 'locked' },
];

const PayrollRunsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const [statusFilter, setStatusFilter] = useState<PayrollDisplayStatus | undefined>(undefined);
  const [yearFilter, setYearFilter] = useState<number>(currentYear);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const apiStatus = STATUS_FILTERS.find((f) => f.value === statusFilter)?.apiStatus;
  const runsQuery = usePayrollRuns({ status: apiStatus, year: yearFilter });
  const { data: allRuns = [] } = usePayrollRuns();
  const createRun = useCreatePayrollRun();
  const deleteRun = useDeletePayrollRun();

  const runs = useMemo(
    () =>
      (runsQuery.data ?? []).filter(
        (run) =>
          (statusFilter !== 'published' && statusFilter !== 'paid') ||
          getRunDisplayStatus(run) === statusFilter,
      ),
    [runsQuery.data, statusFilter],
  );

  // One primary action: continue the open run, or start the next month.
  const latestRun = getLatestRun(allRuns);
  const openRun = latestRun && latestRun.run_status !== 'locked' ? latestRun : undefined;
  const nextPeriod = getNextPayPeriod(allRuns);

  const { register, handleSubmit } = useForm<{ month: FinancialMonth; year: number }>({
    values: { month: nextPeriod.month, year: nextPeriod.year },
  });

  const startRun = async (period: { month: FinancialMonth; year: number }) => {
    try {
      const created = await createRun.mutateAsync(period);
      setIsCreateOpen(false);
      navigate(`/payroll/runs/${created.id}`);
    } catch {
      // Mutation hook shows error toast
    }
  };

  const handleCreate = handleSubmit((data) => startRun({ month: data.month, year: data.year }));

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteRun.mutateAsync(deleteTargetId);
      setDeleteTargetId(null);
    } catch {
      // Mutation hook shows error toast
    }
  };

  const deleteTarget = runs.find((r) => r.id === deleteTargetId);
  const nextPeriodLabel = formatPayPeriod(nextPeriod.month, nextPeriod.year);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Payroll runs"
        subtitle="Calculate, approve and pay monthly payroll."
        actions={
          <div className={styles.headerActions}>
            <Button variant="outline" onClick={() => navigate('/payroll/listing')}>
              <Users size={15} /> Employee salaries
            </Button>
            {openRun ? (
              <Button onClick={() => navigate(`/payroll/runs/${openRun.id}`)}>
                <Play size={15} /> Continue {formatPayPeriod(openRun.month, openRun.year)} payroll
              </Button>
            ) : (
              <Button isLoading={createRun.isPending} onClick={() => void startRun(nextPeriod)}>
                <Play size={15} /> Run payroll for {nextPeriodLabel}
              </Button>
            )}
          </div>
        }
      />

      <div className={styles.filterBar}>
        <div className={styles.filterChips}>
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={`${styles.chip} ${statusFilter === f.value ? styles.chipActive : ''}`}
              onClick={() => setStatusFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className={styles.filterRight}>
          <button type="button" className={styles.linkButton} onClick={() => setIsCreateOpen(true)}>
            Run payroll for another month
          </button>
          <select
            className={styles.yearSelect}
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(Number(e.target.value))}
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {runsQuery.isError ? (
        <ErrorState title="Couldn't load payroll runs" onRetry={() => void runsQuery.refetch()} />
      ) : runsQuery.isLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} className={styles.spin} />
        </div>
      ) : runs.length === 0 ? (
        <div className={styles.emptyState}>
          {statusFilter ? (
            <>
              <p className={styles.emptyTitle}>No runs match this filter</p>
              <Button variant="outline" onClick={() => setStatusFilter(undefined)}>
                Clear filter
              </Button>
            </>
          ) : (
            <>
              <p className={styles.emptyTitle}>No payroll runs in {yearFilter}</p>
              <p className={styles.emptyDesc}>
                Start with {nextPeriodLabel}. Brello pulls attendance and salaries and works out
                everyone&apos;s pay.
              </p>
              {!openRun && (
                <Button isLoading={createRun.isPending} onClick={() => void startRun(nextPeriod)}>
                  <Play size={15} /> Run payroll for {nextPeriodLabel}
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Pay period</th>
                <th>Status</th>
                <th>Employees</th>
                <th>Gross pay</th>
                <th>Deductions</th>
                <th>Net pay</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => {
                const period = formatPayPeriod(run.month, run.year);
                const open = () => navigate(`/payroll/runs/${run.id}`);
                return (
                  <tr
                    key={run.id}
                    className={styles.clickableRow}
                    onClick={open}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') open();
                    }}
                    tabIndex={0}
                    aria-label={`Open ${period} payroll`}
                  >
                    <td className={styles.periodCell}>
                      <Calendar size={14} className={styles.periodIcon} aria-hidden />
                      {period}
                    </td>
                    <td>
                      <PayrollStatusBadge status={getRunDisplayStatus(run)} />
                    </td>
                    <td>{run.total_employees}</td>
                    <td>{formatINR(Number(run.total_gross ?? 0))}</td>
                    <td>{formatINR(Number(run.total_deductions ?? 0))}</td>
                    <td>
                      <strong>{formatINR(Number(run.total_net ?? 0))}</strong>
                    </td>
                    <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      {run.run_status === 'draft' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${period} draft`}
                          onClick={() => setDeleteTargetId(run.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)}>
        <form className={styles.modalBody} onSubmit={handleCreate}>
          <h2>Run payroll for another month</h2>
          <div className={styles.field}>
            <label htmlFor="run-month">Month</label>
            <select id="run-month" {...register('month')}>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="run-year">Year</label>
            <select id="run-year" {...register('year', { valueAsNumber: true })}>
              {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.modalFooter}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={createRun.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createRun.isPending}>
              Start payroll run
            </Button>
          </div>
        </form>
      </Modal>

      <WarningModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        title="Delete draft payroll run?"
        description={
          deleteTarget
            ? `The ${formatPayPeriod(deleteTarget.month, deleteTarget.year)} draft and its calculations will be deleted. This can't be undone.`
            : "This draft and its calculations will be deleted. This can't be undone."
        }
        actionLabel="Delete draft"
        isActionLoading={deleteRun.isPending}
        onAction={handleConfirmDelete}
      />
    </div>
  );
};

export default PayrollRunsPage;
