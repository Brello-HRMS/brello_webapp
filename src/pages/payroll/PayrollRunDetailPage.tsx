import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'react-toastify';

import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Modal } from '../../components/common/Modal/Modal';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import * as payrollApi from '../../features/payroll/api/payrollApi';
import { disburseRunSchema } from '../../features/payroll/validation/payrollSchema';
import { PayslipPreviewModal } from '../../features/payroll/components/PayslipPreviewModal/PayslipPreviewModal';
import { PayrollStatusBadge } from '../../features/payroll/components/PayrollStatusBadge/PayrollStatusBadge';
import {
  useAdminPayslip,
  useCalculatePayrollRun,
  useDisbursePayrollRun,
  useLockPayrollRun,
  usePayrollRunDetail,
  usePayrollRunItems,
  usePayrollRunValidation,
  useReprocessPayrollItem,
} from '../../features/payroll/hooks/usePayrollRuns';
import {
  formatPayPeriod,
  getItemDisplayStatus,
  getRunDisplayStatus,
} from '../../features/payroll/utils/payrollStatus';
import { downloadFile, payslipFileName } from '../../features/payroll/utils/downloadFile';
import { formatINR } from '../../utils/numberUtils';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import { RunAdjustmentsModal } from './components/RunAdjustmentsModal';
import { RUN_STEPS, RunStepper } from './components/RunStepper';
import { SalaryAssignDrawer } from './components/SalaryAssignDrawer';
import styles from './PayrollRunDetailPage.module.scss';

import type {
  PayrollItemStatus,
  PayrollRunItem,
} from '../../features/payroll/types/payrollConfigTypes';

const ITEM_FILTERS: { label: string; value?: PayrollItemStatus }[] = [
  { label: 'All' },
  { label: 'Needs attention', value: 'error' },
  { label: 'Calculated', value: 'processed' },
  { label: 'Not calculated', value: 'pending' },
];

const itemName = (item: PayrollRunItem) =>
  [item.user?.first_name, item.user?.last_name].filter(Boolean).join(' ') || item.user_id;

const PayrollRunDetailPage: React.FC = () => {
  const { runId = '' } = useParams<{ runId: string }>();
  const navigate = useNavigate();

  const [itemStatusFilter, setItemStatusFilter] = useState<PayrollItemStatus | undefined>(
    undefined,
  );
  const [adjustingItem, setAdjustingItem] = useState<PayrollRunItem | null>(null);
  const [salaryItem, setSalaryItem] = useState<PayrollRunItem | null>(null);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isDisburseOpen, setIsDisburseOpen] = useState(false);
  const [payslipItemId, setPayslipItemId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const {
    register: registerDisb,
    handleSubmit: handleDisbSubmit,
    reset: resetDisb,
  } = useForm<{ reference: string }>({
    resolver: zodResolver(disburseRunSchema) as never,
    defaultValues: { reference: '' },
  });

  const runQuery = usePayrollRunDetail(runId);
  const run = runQuery.data;
  const { data: validation } = usePayrollRunValidation(runId);
  const itemsQuery = usePayrollRunItems(runId, {
    status: itemStatusFilter,
    page: 1,
    limit: 200,
  });
  const { data: errorItemsResponse } = usePayrollRunItems(runId, {
    status: 'error',
    page: 1,
    limit: 200,
  });

  const calculateRun = useCalculatePayrollRun(runId);
  const reprocessItem = useReprocessPayrollItem(runId);
  const lockRun = useLockPayrollRun(runId);
  const disburseRun = useDisbursePayrollRun(runId);
  const { data: adminPayslip, isLoading: isPayslipLoading } = useAdminPayslip(runId, payslipItemId);

  const items = itemsQuery.data?.data ?? [];
  const errorItems = (errorItemsResponse?.data ?? []).filter((i) => i.item_status === 'error');
  const isLocked = run?.run_status === 'locked';
  const isProcessing = run?.run_status === 'processing';
  const periodLabel = run ? formatPayPeriod(run.month, run.year) : 'Payroll run';
  useBreadcrumbLabel(runId, run ? periodLabel : null);

  const errorCount = validation?.counts.error ?? errorItems.length;
  const pendingCount = validation?.counts.pending ?? 0;
  const pendingCorrections = validation?.corrections.pending_count ?? 0;
  const unapprovedAttendance =
    validation && !validation.attendance.finalized
      ? validation.attendance.pending_approval_count
      : 0;

  const canPublish =
    run?.run_status === 'completed' && !!validation && pendingCount === 0 && errorCount === 0;

  // Where the run is in Calculate → Fix exceptions → Approve & publish → Mark as paid.
  const currentStep = !run
    ? 0
    : run.run_status === 'draft' || run.run_status === 'processing'
      ? 0
      : run.run_status === 'completed'
        ? canPublish
          ? 2
          : 1
        : run.is_disbursed
          ? RUN_STEPS.length
          : 3;

  const reprocessingItemId = reprocessItem.isPending ? reprocessItem.variables : undefined;

  const handleCalculate = () => {
    if (!run || calculateRun.isPending) return;
    calculateRun.mutate(run.run_status);
  };

  const handleExportCsv = async () => {
    try {
      const report = await payrollApi.getPayrollRunReport(runId);
      const header = [
        'Employee name',
        'Status',
        'Working days',
        'Present days',
        'Paid leave',
        'LOP days',
        'Gross',
        'Deductions',
        'Reimbursements',
        'Net pay',
        'Employer contribution',
      ];
      const lines = [
        header.join(','),
        ...report.rows.map((r) =>
          [
            `"${(r.employee_name || r.employee_id).replace(/"/g, '""')}"`,
            r.status,
            r.working_days,
            r.present_days,
            r.paid_leave_days,
            r.lop_days,
            r.gross,
            r.deductions,
            r.reimbursements,
            r.net,
            r.employer_contribution,
          ].join(','),
        ),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payroll-${periodLabel.replace(/\s+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export payroll CSV');
    }
  };

  const handleDownloadPdf = async (item: { id: string; name?: string }) => {
    try {
      setDownloadingPdfId(item.id);
      const { url } = await payrollApi.getAdminPayslipPdfUrl(runId, item.id);
      await downloadFile(url, payslipFileName(periodLabel, item.name));
    } catch {
      toast.error('Failed to download payslip PDF');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handlePublish = async () => {
    try {
      await lockRun.mutateAsync();
      setIsPublishOpen(false);
    } catch {
      // Mutation hook shows error toast
    }
  };

  const handleDisburse = handleDisbSubmit(
    async (data) => {
      if (disburseRun.isPending || !run || run.is_disbursed) return;
      try {
        await disburseRun.mutateAsync({ reference: data.reference || undefined });
        resetDisb({ reference: '' });
        setIsDisburseOpen(false);
      } catch {
        // Mutation hook shows error toast
      }
    },
    (errs) => {
      toast.error(errs.reference?.message || 'Invalid reference');
    },
  );

  const openItem = (item: PayrollRunItem) => {
    if (item.item_status === 'error' && !isLocked) setSalaryItem(item);
    else if (item.item_status === 'processed') setPayslipItemId(item.id);
  };

  if (runQuery.isError) {
    return (
      <ErrorState
        title="Couldn't load this payroll run"
        description="It may have been deleted, or the connection dropped."
        onRetry={() => void runQuery.refetch()}
      >
        <Button variant="outline" onClick={() => navigate('/payroll/runs')}>
          Back to payroll runs
        </Button>
      </ErrorState>
    );
  }

  if (runQuery.isLoading || !run) {
    return (
      <div className={styles.loader}>
        <Loader2 size={28} className={styles.spin} />
      </div>
    );
  }

  const payslipItem = items.find((i) => i.id === payslipItemId);

  const renderStepAction = () => {
    switch (currentStep) {
      case 0:
        return (
          <>
            <div className={styles.stepText}>
              <h2>Calculate payroll</h2>
              <p>
                Pulls attendance, leave and salaries for every eligible employee and works out their
                pay. You can recalculate any time before publishing.
              </p>
              {pendingCorrections > 0 && (
                <p className={styles.stepBlocked}>
                  Resolve {pendingCorrections} pending attendance correction
                  {pendingCorrections === 1 ? '' : 's'} first.
                </p>
              )}
            </div>
            <Button
              isLoading={calculateRun.isPending || isProcessing}
              disabled={isProcessing || pendingCorrections > 0}
              onClick={handleCalculate}
            >
              {isProcessing ? 'Calculating…' : 'Calculate payroll'}
            </Button>
          </>
        );
      case 1:
        return (
          <>
            <div className={styles.stepText}>
              <h2>Fix exceptions</h2>
              <p>
                {errorCount > 0
                  ? `${errorCount} employee${errorCount === 1 ? '' : 's'} could not be calculated. Fix them below; each one is recalculated as soon as you save.`
                  : `${pendingCount} employee${pendingCount === 1 ? ' is' : 's are'} not calculated yet. Recalculate to include them.`}
              </p>
            </div>
            <Button
              variant={errorCount > 0 ? 'outline' : 'primary'}
              isLoading={calculateRun.isPending}
              onClick={handleCalculate}
            >
              <RefreshCw size={14} /> Recalculate all
            </Button>
          </>
        );
      case 2:
        return (
          <>
            <div className={styles.stepText}>
              <h2>Approve & publish payslips</h2>
              <p>
                Check the totals and employees below. Publishing sends payslips to every employee
                and locks the run.
              </p>
            </div>
            <div className={styles.stepButtons}>
              <Button
                variant="outline"
                isLoading={calculateRun.isPending}
                onClick={handleCalculate}
              >
                <RefreshCw size={14} /> Recalculate
              </Button>
              <Button variant="success" onClick={() => setIsPublishOpen(true)}>
                <CheckCircle2 size={14} /> Approve & publish payslips
              </Button>
            </div>
          </>
        );
      case 3:
        return (
          <>
            <div className={styles.stepText}>
              <h2>Mark as paid</h2>
              <p>
                Once the salaries are transferred, record it here so employees see them as paid.
              </p>
            </div>
            <Button onClick={() => setIsDisburseOpen(true)}>
              <CheckCircle2 size={14} /> Mark as paid
            </Button>
          </>
        );
      default:
        return (
          <div className={styles.stepText}>
            <h2>Payroll complete</h2>
            <p>
              Payslips are published and salaries are marked as paid
              {run.disbursed_at
                ? ` on ${new Date(run.disbursed_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}`
                : ''}
              {run.disbursement_reference ? ` (reference ${run.disbursement_reference})` : ''}.
            </p>
          </div>
        );
    }
  };

  const hasFilter = itemStatusFilter !== undefined;

  return (
    <div className={styles.page}>
      <PageHeader
        title={`Payroll — ${periodLabel}`}
        titleExtra={<PayrollStatusBadge status={getRunDisplayStatus(run)} />}
        actions={
          <div className={styles.topActions}>
            <Button variant="outline" onClick={() => navigate('/payroll/runs')}>
              <ArrowLeft size={14} /> All runs
            </Button>
            {(run.run_status === 'completed' || isLocked) && (
              <Button variant="outline" onClick={handleExportCsv}>
                <FileSpreadsheet size={14} /> Export CSV
              </Button>
            )}
          </div>
        }
      />

      <RunStepper current={currentStep} />
      <div className={styles.stepPanel}>{renderStepAction()}</div>

      {!isLocked && errorItems.length > 0 && (
        <div className={`${styles.alertBox} ${styles.alertError}`} role="alert">
          <AlertTriangle size={18} />
          <div className={styles.alertContent}>
            <strong>
              {errorItems.length} employee{errorItems.length === 1 ? '' : 's'} need
              {errorItems.length === 1 ? 's' : ''} attention
            </strong>
            <ul className={styles.exceptionList}>
              {errorItems.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>{itemName(item)}</strong>
                    {item.error_message ? ` — ${item.error_message}` : ''}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={reprocessingItemId === item.id}
                    onClick={() => setSalaryItem(item)}
                  >
                    Assign salary
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {!isLocked && pendingCorrections > 0 && (
        <div className={`${styles.alertBox} ${styles.alertError}`}>
          <AlertTriangle size={18} />
          <div>
            <strong>
              {pendingCorrections} pending attendance correction
              {pendingCorrections === 1 ? '' : 's'}.
            </strong>{' '}
            Corrected hours can change pay, so resolve them before calculating.{' '}
            <Link to="/approvals?tab=corrections" className={styles.alertLink}>
              Review corrections
            </Link>
          </div>
        </div>
      )}

      {!isLocked && unapprovedAttendance > 0 && (
        <div className={`${styles.alertBox} ${styles.alertWarn}`}>
          <AlertTriangle size={18} />
          <div>
            {unapprovedAttendance} employee{unapprovedAttendance === 1 ? ' has' : 's have'}{' '}
            unapproved attendance in this pay period.{' '}
            <Link to="/attendance/daily" className={styles.alertLink}>
              Review attendance
            </Link>
          </div>
        </div>
      )}

      <div className={styles.summaryGrid}>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Employees</div>
          <div className={styles.cardValue}>{run.total_employees}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Gross pay</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_gross ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Deductions</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_deductions ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Reimbursements</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_reimbursement ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Net pay</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_net ?? 0))}</div>
        </div>
      </div>

      <div className={styles.filterRow}>
        <div className={styles.chips}>
          {ITEM_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={`${styles.chip} ${itemStatusFilter === f.value ? styles.chipActive : ''}`}
              onClick={() => setItemStatusFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {itemsQuery.isError ? (
        <ErrorState title="Couldn't load employees" onRetry={() => void itemsQuery.refetch()} />
      ) : itemsQuery.isLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} className={styles.spin} />
        </div>
      ) : items.length === 0 ? (
        <div className={styles.emptyState}>
          {hasFilter ? (
            <>
              <p className={styles.emptyTitle}>No employees match this filter</p>
              <Button variant="outline" onClick={() => setItemStatusFilter(undefined)}>
                Clear filter
              </Button>
            </>
          ) : run.run_status === 'draft' ? (
            <>
              <p className={styles.emptyTitle}>No employees yet</p>
              <p className={styles.emptyDesc}>
                Calculate payroll to add everyone who is eligible for {periodLabel}.
              </p>
            </>
          ) : (
            <p className={styles.emptyTitle}>No employees in this run</p>
          )}
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Status</th>
                <th>Working / present days</th>
                <th>LOP days</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net pay</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const name = itemName(item);
                const isClickable =
                  item.item_status === 'processed' || (item.item_status === 'error' && !isLocked);
                return (
                  <tr
                    key={item.id}
                    className={isClickable ? styles.clickableRow : undefined}
                    onClick={isClickable ? () => openItem(item) : undefined}
                    onKeyDown={
                      isClickable
                        ? (e) => {
                            if (e.key === 'Enter') openItem(item);
                          }
                        : undefined
                    }
                    tabIndex={isClickable ? 0 : undefined}
                    aria-label={
                      isClickable
                        ? item.item_status === 'error'
                          ? `Fix salary for ${name}`
                          : `View payslip for ${name}`
                        : undefined
                    }
                  >
                    <td>
                      <strong>{name}</strong>
                      {item.error_message && (
                        <div className={styles.itemError}>{item.error_message}</div>
                      )}
                    </td>
                    <td>
                      <PayrollStatusBadge status={getItemDisplayStatus(item, run.run_status)} />
                    </td>
                    <td>
                      {item.total_working_days} / {item.present_days}
                    </td>
                    <td>{item.lop_days}</td>
                    <td>{formatINR(Number(item.gross ?? 0))}</td>
                    <td>{formatINR(Number(item.deductions_total ?? 0))}</td>
                    <td>
                      <strong>{formatINR(Number(item.net ?? 0))}</strong>
                    </td>
                    <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <div className={styles.rowActions}>
                        {!isLocked && item.item_status === 'error' && (
                          <Button size="sm" variant="outline" onClick={() => setSalaryItem(item)}>
                            Assign salary
                          </Button>
                        )}
                        {!isLocked && item.item_status !== 'error' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setAdjustingItem(item)}
                          >
                            <Plus size={12} /> Adjust
                          </Button>
                        )}
                        {!isLocked && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Recalculate ${name}`}
                            title="Recalculate"
                            isLoading={reprocessingItemId === item.id}
                            disabled={!!reprocessingItemId && reprocessingItemId !== item.id}
                            onClick={() => reprocessItem.mutate(item.id)}
                          >
                            {reprocessingItemId !== item.id && <RefreshCw size={12} />}
                          </Button>
                        )}
                        {isLocked && item.item_status === 'processed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-label={`Download payslip PDF for ${name}`}
                            isLoading={downloadingPdfId === item.id}
                            onClick={() => void handleDownloadPdf({ id: item.id, name })}
                          >
                            {downloadingPdfId !== item.id && <Download size={12} />} PDF
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RunAdjustmentsModal
        runId={runId}
        item={adjustingItem}
        onClose={(changed) => {
          if (changed && adjustingItem) reprocessItem.mutate(adjustingItem.id);
          setAdjustingItem(null);
        }}
      />

      <SalaryAssignDrawer
        employeeId={salaryItem?.user_id ?? null}
        employeeName={salaryItem ? itemName(salaryItem) : undefined}
        onClose={() => setSalaryItem(null)}
        onSaved={() => {
          if (salaryItem) reprocessItem.mutate(salaryItem.id);
        }}
      />

      <WarningModal
        isOpen={isPublishOpen}
        onClose={() => setIsPublishOpen(false)}
        title="Approve & publish payslips?"
        description={
          <>
            <strong>{periodLabel}</strong> · {run.total_employees} employee
            {run.total_employees === 1 ? '' : 's'} · Total net pay{' '}
            <strong>{formatINR(Number(run.total_net ?? 0))}</strong>
            <br />
            Payslips are sent to every employee and the run can no longer be changed.
          </>
        }
        actionLabel="Approve & publish"
        actionVariant="primary"
        isActionLoading={lockRun.isPending}
        onAction={handlePublish}
      />

      <Modal isOpen={isDisburseOpen} onClose={() => setIsDisburseOpen(false)}>
        <form className={styles.modalBody} onSubmit={handleDisburse}>
          <h2>Mark {periodLabel} payroll as paid</h2>
          <p className={styles.modalHint}>
            {run.total_employees} employee{run.total_employees === 1 ? '' : 's'} ·{' '}
            {formatINR(Number(run.total_net ?? 0))} net pay
          </p>
          <div className={styles.fieldRow}>
            <label htmlFor="disb-ref">Bank or UTR reference (optional)</label>
            <input
              id="disb-ref"
              type="text"
              {...registerDisb('reference')}
              placeholder="e.g. UTR-JUN-2026-001"
            />
          </div>
          <div className={styles.modalFooter}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDisburseOpen(false)}
              disabled={disburseRun.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={disburseRun.isPending}>
              Mark as paid
            </Button>
          </div>
        </form>
      </Modal>

      <PayslipPreviewModal
        isOpen={!!payslipItemId}
        onClose={() => setPayslipItemId(null)}
        payslip={adminPayslip}
        isLoading={isPayslipLoading}
        onDownloadPdf={
          isLocked && payslipItemId
            ? () =>
                void handleDownloadPdf({
                  id: payslipItemId,
                  name: payslipItem ? itemName(payslipItem) : undefined,
                })
            : undefined
        }
        isDownloading={!!payslipItemId && downloadingPdfId === payslipItemId}
      />
    </div>
  );
};

export default PayrollRunDetailPage;
