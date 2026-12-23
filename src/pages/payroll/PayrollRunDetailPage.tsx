import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';

import { Button } from '../../components/common/Button/Button';
import { Modal } from '../../components/common/Modal/Modal';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import * as payrollApi from '../../features/payroll/api/payrollApi';
import {
  disburseRunSchema,
  runAdjustmentSchema,
} from '../../features/payroll/validation/payrollSchema';
import { PayslipPreviewModal } from '../../features/payroll/components/PayslipPreviewModal/PayslipPreviewModal';
import {
  useAddRunItemAdjustment,
  useAdminPayslip,
  useDeleteRunItemAdjustment,
  useDisbursePayrollRun,
  useLockPayrollRun,
  usePayrollRunDetail,
  usePayrollRunItems,
  usePayrollRunValidation,
  usePreparePayrollRun,
  useProcessPayrollRun,
  useReprocessPayrollItem,
  useRunItemAdjustments,
} from '../../features/payroll/hooks/usePayrollRuns';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { formatINR } from '../../utils/numberUtils';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import styles from './PayrollRunDetailPage.module.scss';

import type {
  AdjustmentType,
  PayrollItemStatus,
  PayrollRunItem,
} from '../../features/payroll/types/payrollConfigTypes';

const MONTH_NAMES: Record<string, string> = {
  jan: 'January',
  feb: 'February',
  mar: 'March',
  apr: 'April',
  may: 'May',
  jun: 'June',
  jul: 'July',
  aug: 'August',
  sep: 'September',
  oct: 'October',
  nov: 'November',
  dec: 'December',
};

const PayrollRunDetailPage: React.FC = () => {
  const { runId = '' } = useParams<{ runId: string }>();
  const navigate = useNavigate();

  const [itemStatusFilter, setItemStatusFilter] = useState<PayrollItemStatus | undefined>(
    undefined,
  );
  const [adjustingItem, setAdjustingItem] = useState<PayrollRunItem | null>(null);
  const [isDisburseOpen, setIsDisburseOpen] = useState(false);
  const [payslipItemId, setPayslipItemId] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const {
    register: registerAdj,
    handleSubmit: handleAdjSubmit,
    reset: resetAdj,
  } = useForm<{ adjustment_type: AdjustmentType; amount: number; reason: string }>({
    resolver: zodResolver(runAdjustmentSchema) as never,
    defaultValues: {
      adjustment_type: 'bonus',
      amount: undefined as unknown as number,
      reason: '',
    },
  });

  const {
    register: registerDisb,
    handleSubmit: handleDisbSubmit,
    reset: resetDisb,
  } = useForm<{ reference: string }>({
    resolver: zodResolver(disburseRunSchema) as never,
    defaultValues: { reference: '' },
  });

  const { data: run, isLoading: isRunLoading } = usePayrollRunDetail(runId);
  const { data: validation } = usePayrollRunValidation(runId);
  const { data: itemsResponse, isLoading: isItemsLoading } = usePayrollRunItems(runId, {
    status: itemStatusFilter,
    page: 1,
    limit: 200,
  });

  const prepareRun = usePreparePayrollRun(runId);
  const processRun = useProcessPayrollRun(runId);
  const reprocessItem = useReprocessPayrollItem(runId);
  const lockRun = useLockPayrollRun(runId);
  const disburseRun = useDisbursePayrollRun(runId);

  const { data: adjustments = [] } = useRunItemAdjustments(runId, adjustingItem?.id ?? null);
  const addAdjustment = useAddRunItemAdjustment(runId, adjustingItem?.id ?? '');
  const deleteAdjustment = useDeleteRunItemAdjustment(runId, adjustingItem?.id ?? '');
  const { data: adminPayslip, isLoading: isPayslipLoading } = useAdminPayslip(runId, payslipItemId);

  const items = itemsResponse?.data ?? [];
  const isLocked = run?.run_status === 'locked';
  const periodLabel = run
    ? `${MONTH_NAMES[run.month] ?? run.month.toUpperCase()} ${run.year}`
    : 'Payroll Run';
  useBreadcrumbLabel(runId, run ? periodLabel : null);

  const canLock = useMemo(() => {
    if (!run || run.run_status !== 'completed') return false;
    if (!validation) return false;
    return validation.counts.pending === 0 && validation.counts.error === 0;
  }, [run, validation]);

  const handleExportCsv = async () => {
    try {
      const report = await payrollApi.getPayrollRunReport(runId);
      const header = [
        'Employee Name',
        'Status',
        'Working Days',
        'Present Days',
        'Paid Leave',
        'LOP Days',
        'Gross',
        'Deductions',
        'Reimbursements',
        'Net Pay',
        'Employer Contribution',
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
      a.download = `payroll-${run?.month ?? 'run'}-${run?.year ?? ''}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export payroll CSV report');
    }
  };

  const handleDownloadPdf = async (itemId: string) => {
    try {
      setDownloadingPdfId(itemId);
      const { url } = await payrollApi.getAdminPayslipPdfUrl(runId, itemId);
      const resolved = resolveAssetUrl(url) ?? url;
      window.open(resolved, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Failed to download payslip PDF');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleAddAdjustment = handleAdjSubmit(
    async (data) => {
      if (!adjustingItem) return;
      try {
        await addAdjustment.mutateAsync({
          adjustment_type: data.adjustment_type,
          amount: data.amount,
          reason: data.reason || undefined,
        });
        resetAdj({
          adjustment_type: data.adjustment_type,
          amount: undefined as unknown as number,
          reason: '',
        });
      } catch {
        // Mutation hook shows error toast
      }
    },
    (errs) => {
      const msg =
        errs.amount?.message ||
        errs.reason?.message ||
        errs.adjustment_type?.message ||
        'Enter a positive adjustment amount';
      toast.error(msg);
    },
  );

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

  if (isRunLoading || !run) {
    return (
      <div className={styles.loader}>
        <Loader2 size={28} className={styles.spin} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title={`Payroll Run — ${periodLabel}`}
        subtitle={`Status: ${run.run_status.toUpperCase()}${run.is_disbursed ? ' • DISBURSED' : ''}`}
        actions={
          <div className={styles.topActions}>
            <Button variant="outline" onClick={() => navigate('/payroll/runs')}>
              <ArrowLeft size={14} /> All Runs
            </Button>

            {!isLocked && run.run_status === 'draft' && (
              <Button
                variant="outline"
                isLoading={prepareRun.isPending}
                onClick={() => prepareRun.mutate()}
              >
                <RefreshCw size={14} /> Prepare Roster
              </Button>
            )}

            {!isLocked && (
              <Button
                isLoading={processRun.isPending || run.run_status === 'processing'}
                disabled={
                  run.run_status === 'processing' ||
                  (validation ? !validation.can_process && run.run_status === 'draft' : false)
                }
                onClick={() => processRun.mutate()}
              >
                <Play size={14} />{' '}
                {run.run_status === 'processing'
                  ? 'Processing…'
                  : run.run_status === 'completed'
                    ? 'Re-Process Run'
                    : 'Process Run'}
              </Button>
            )}

            {run.run_status === 'completed' && (
              <Button
                variant="success"
                isLoading={lockRun.isPending}
                disabled={!canLock}
                onClick={() => lockRun.mutate()}
              >
                <Lock size={14} /> Lock Run
              </Button>
            )}

            {isLocked && !run.is_disbursed && (
              <Button onClick={() => setIsDisburseOpen(true)}>
                <CheckCircle2 size={14} /> Mark Disbursed
              </Button>
            )}

            {(run.run_status === 'completed' || isLocked) && (
              <Button variant="outline" onClick={handleExportCsv}>
                <FileSpreadsheet size={14} /> Export CSV
              </Button>
            )}
          </div>
        }
      />

      <div className={styles.summaryGrid}>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Employees</div>
          <div className={styles.cardValue}>{run.total_employees}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total Gross</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_gross ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total Deductions</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_deductions ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Reimbursements</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_reimbursement ?? 0))}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total Net Pay</div>
          <div className={styles.cardValue}>{formatINR(Number(run.total_net ?? 0))}</div>
        </div>
      </div>

      {validation && validation.blocking.length > 0 && (
        <div className={`${styles.alertBox} ${styles.alertError}`}>
          <AlertTriangle size={18} />
          <div>
            <strong>{validation.blocking.length} blocking error(s):</strong> Assign salary
            structures for these employees and prepare or reprocess before locking.
          </div>
        </div>
      )}

      {validation && validation.corrections.pending_count > 0 && (
        <div className={`${styles.alertBox} ${styles.alertError}`}>
          <AlertTriangle size={18} />
          <div>
            <strong>
              {validation.corrections.pending_count} pending attendance correction(s):
            </strong>{' '}
            Resolve auto-checkout corrections before processing payroll.
          </div>
        </div>
      )}

      {validation && !validation.attendance.finalized && (
        <div className={`${styles.alertBox} ${styles.alertWarn}`}>
          <AlertTriangle size={18} />
          <div>
            {validation.attendance.pending_approval_count} employee(s) still have unapproved
            attendance logs in this pay period.
          </div>
        </div>
      )}

      <div className={styles.filterRow}>
        <div className={styles.chips}>
          {(
            [
              { label: 'All' },
              { label: 'Pending', value: 'pending' },
              { label: 'Processed', value: 'processed' },
              { label: 'Error', value: 'error' },
            ] as { label: string; value?: PayrollItemStatus }[]
          ).map((f) => (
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

      {isItemsLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} className={styles.spin} />
        </div>
      ) : (
        <div className={styles.tableCard}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Status</th>
                <th>Work / Present</th>
                <th>LOP</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Payout</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const name =
                  [item.user?.first_name, item.user?.last_name].filter(Boolean).join(' ') ||
                  item.user_id;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{name}</strong>
                      {item.error_message && (
                        <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 2 }}>
                          {item.error_message}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`${styles.statusBadge} ${styles[`item_${item.item_status}`]}`}
                      >
                        {item.item_status}
                      </span>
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
                    <td>{item.payout_status === 'paid' ? 'Paid' : 'Pending'}</td>
                    <td>
                      <div className={styles.rowActions}>
                        {!isLocked && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setAdjustingItem(item)}
                            >
                              <Plus size={12} /> Adjust
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={reprocessItem.isPending}
                              onClick={() => reprocessItem.mutate(item.id)}
                            >
                              <RefreshCw size={12} />
                            </Button>
                          </>
                        )}
                        {item.item_status === 'processed' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPayslipItemId(item.id)}
                            >
                              <Eye size={12} /> Payslip
                            </Button>
                            {isLocked && (
                              <Button
                                size="sm"
                                variant="outline"
                                isLoading={downloadingPdfId === item.id}
                                onClick={() => handleDownloadPdf(item.id)}
                              >
                                <Download size={12} /> PDF
                              </Button>
                            )}
                          </>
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

      {/* Adjustments Modal */}
      <Modal isOpen={!!adjustingItem} onClose={() => setAdjustingItem(null)}>
        <form className={styles.modalBody} onSubmit={handleAddAdjustment}>
          <h2>
            Adjustments —{' '}
            {[adjustingItem?.user?.first_name, adjustingItem?.user?.last_name]
              .filter(Boolean)
              .join(' ') || adjustingItem?.user_id}
          </h2>
          <div className={styles.fieldRow}>
            <label htmlFor="adj-type">Type</label>
            <select id="adj-type" {...registerAdj('adjustment_type')}>
              <option value="bonus">Bonus (+)</option>
              <option value="deduction">Deduction (-)</option>
            </select>
          </div>
          <div className={styles.fieldRow}>
            <label htmlFor="adj-amount">Amount (₹)</label>
            <input
              id="adj-amount"
              type="number"
              min="1"
              {...registerAdj('amount', { valueAsNumber: true })}
              placeholder="e.g. 2500"
            />
          </div>
          <div className={styles.fieldRow}>
            <label htmlFor="adj-reason">Reason</label>
            <input
              id="adj-reason"
              type="text"
              {...registerAdj('reason')}
              placeholder="Optional note"
            />
          </div>
          <Button type="submit" isLoading={addAdjustment.isPending}>
            Add Adjustment
          </Button>

          {adjustments.length > 0 && (
            <div className={styles.adjList}>
              {adjustments.map((adj) => (
                <div key={adj.id} className={styles.adjRow}>
                  <div>
                    <strong style={{ textTransform: 'capitalize' }}>{adj.adjustment_type}</strong>:{' '}
                    {formatINR(Number(adj.amount))}
                    {adj.reason ? ` — ${adj.reason}` : ''}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteAdjustment.mutate(adj.id)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className={styles.modalFooter}>
            <Button type="button" variant="outline" onClick={() => setAdjustingItem(null)}>
              Done
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Modal */}
      <Modal isOpen={isDisburseOpen} onClose={() => setIsDisburseOpen(false)}>
        <form className={styles.modalBody} onSubmit={handleDisburse}>
          <h2>Record Salary Disbursement</h2>
          <div className={styles.fieldRow}>
            <label htmlFor="disb-ref">Bank / UTR Reference</label>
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
              Confirm Disbursement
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
          isLocked && payslipItemId ? () => handleDownloadPdf(payslipItemId) : undefined
        }
        isDownloading={!!payslipItemId && downloadingPdfId === payslipItemId}
      />
    </div>
  );
};

export default PayrollRunDetailPage;
