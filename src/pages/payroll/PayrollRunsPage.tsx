import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Eye, Loader2, Plus, Trash2, Users } from 'lucide-react';

import { Button } from '../../components/common/Button/Button';
import { Modal } from '../../components/common/Modal/Modal';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { NoDataFound } from '../../components/common/NoDataFound/NoDataFound';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import {
  useCreatePayrollRun,
  useDeletePayrollRun,
  usePayrollRuns,
} from '../../features/payroll/hooks/usePayrollRuns';
import { formatINR } from '../../utils/numberUtils';

import styles from './PayrollRunsPage.module.scss';

import type {
  FinancialMonth,
  PayrollRunStatus,
} from '../../features/payroll/types/payrollConfigTypes';

const MONTHS: { value: FinancialMonth; label: string }[] = [
  { value: 'jan', label: 'January' },
  { value: 'feb', label: 'February' },
  { value: 'mar', label: 'March' },
  { value: 'apr', label: 'April' },
  { value: 'may', label: 'May' },
  { value: 'jun', label: 'June' },
  { value: 'jul', label: 'July' },
  { value: 'aug', label: 'August' },
  { value: 'sep', label: 'September' },
  { value: 'oct', label: 'October' },
  { value: 'nov', label: 'November' },
  { value: 'dec', label: 'December' },
];

const STATUS_FILTERS: { label: string; value?: PayrollRunStatus }[] = [
  { label: 'All' },
  { label: 'Draft', value: 'draft' },
  { label: 'Completed', value: 'completed' },
  { label: 'Locked', value: 'locked' },
];

const MONTH_LABEL_MAP = Object.fromEntries(MONTHS.map((m) => [m.value, m.label]));

const PayrollRunsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const [statusFilter, setStatusFilter] = useState<PayrollRunStatus | undefined>(undefined);
  const [yearFilter, setYearFilter] = useState<number>(currentYear);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newMonth, setNewMonth] = useState<FinancialMonth>(MONTHS[new Date().getMonth()].value);
  const [newYear, setNewYear] = useState<number>(currentYear);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const { data: runs = [], isLoading } = usePayrollRuns({
    status: statusFilter,
    year: yearFilter,
  });
  const createRun = useCreatePayrollRun();
  const deleteRun = useDeletePayrollRun();

  const handleCreate = async () => {
    try {
      const created = await createRun.mutateAsync({ month: newMonth, year: newYear });
      setIsCreateOpen(false);
      navigate(`/payroll/runs/${created.id}`);
    } catch {
      // Mutation hook shows error toast
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteRun.mutateAsync(deleteTargetId);
      setDeleteTargetId(null);
    } catch {
      // Mutation hook shows error toast
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Payroll Runs"
        subtitle="Prepare, calculate, lock, and disburse monthly payroll runs."
        actions={
          <div className={styles.headerActions}>
            <Button variant="outline" onClick={() => navigate('/payroll/listing')}>
              <Users size={15} /> Employee Salaries
            </Button>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus size={15} /> New Payroll Run
            </Button>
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

      {isLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} className={styles.spin} />
        </div>
      ) : runs.length === 0 ? (
        <NoDataFound
          title="No Payroll Runs Found"
          description="Create a monthly payroll run to prepare attendance, run calculations, and generate payslips."
        />
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Pay Period</th>
                <th>Status</th>
                <th>Employees</th>
                <th>Gross Pay</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Payout</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td
                    className={styles.periodCell}
                    onClick={() => navigate(`/payroll/runs/${run.id}`)}
                  >
                    <Calendar size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                    {MONTH_LABEL_MAP[run.month] ?? run.month.toUpperCase()} {run.year}
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles[`badge_${run.run_status}`]}`}>
                      {run.run_status}
                    </span>
                  </td>
                  <td>{run.total_employees}</td>
                  <td>{formatINR(Number(run.total_gross ?? 0))}</td>
                  <td>{formatINR(Number(run.total_deductions ?? 0))}</td>
                  <td>
                    <strong>{formatINR(Number(run.total_net ?? 0))}</strong>
                  </td>
                  <td>
                    {run.is_disbursed ? (
                      <span className={`${styles.badge} ${styles.badgeDisbursed}`}>Disbursed</span>
                    ) : (
                      <span>Pending</span>
                    )}
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/payroll/runs/${run.id}`)}
                      >
                        <Eye size={14} /> Open
                      </Button>
                      {run.run_status === 'draft' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${run.month} ${run.year}`}
                          isLoading={deleteRun.isPending}
                          onClick={() => setDeleteTargetId(run.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)}>
        <div className={styles.modalBody}>
          <h2>Create Monthly Payroll Run</h2>
          <div className={styles.field}>
            <label htmlFor="run-month">Month</label>
            <select
              id="run-month"
              value={newMonth}
              onChange={(e) => setNewMonth(e.target.value as FinancialMonth)}
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="run-year">Year</label>
            <select
              id="run-year"
              value={newYear}
              onChange={(e) => setNewYear(Number(e.target.value))}
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.modalFooter}>
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={createRun.isPending}
            >
              Cancel
            </Button>
            <Button onClick={handleCreate} isLoading={createRun.isPending}>
              Create Draft Run
            </Button>
          </div>
        </div>
      </Modal>

      <WarningModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        title="Delete Draft Payroll Run?"
        description="Are you sure you want to delete this draft payroll run? This action cannot be undone."
        actionLabel="Delete"
        isActionLoading={deleteRun.isPending}
        onAction={handleConfirmDelete}
      />
    </div>
  );
};

export default PayrollRunsPage;
