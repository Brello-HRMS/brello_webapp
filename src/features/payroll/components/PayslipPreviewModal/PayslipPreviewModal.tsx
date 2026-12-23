import React from 'react';
import { Download, Loader2 } from 'lucide-react';

import { Button } from '../../../../components/common/Button/Button';
import { Modal } from '../../../../components/common/Modal/Modal';
import { formatINR } from '../../../../utils/numberUtils';

import type { PayrollPayslip } from '../../types/payrollConfigTypes';

interface PayslipPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  payslip?: PayrollPayslip;
  isLoading: boolean;
  onDownloadPdf?: () => void;
  isDownloading?: boolean;
}

const MONTH_LABELS: Record<string, string> = {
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

export const PayslipPreviewModal: React.FC<PayslipPreviewModalProps> = ({
  isOpen,
  onClose,
  payslip,
  isLoading,
  onDownloadPdf,
  isDownloading = false,
}) => {
  const periodTitle = payslip
    ? `${MONTH_LABELS[payslip.period.month] ?? payslip.period.month.toUpperCase()} ${payslip.period.year}`
    : '';

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div
        style={{
          padding: '24px',
          minWidth: 'min(580px, 88vw)',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        {isLoading || !payslip ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
            <Loader2 size={28} />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                paddingRight: '28px',
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: '18px',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  Payslip — {periodTitle}
                </h2>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '13px',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  {payslip.employee.name || payslip.employee.user_id}
                </p>
              </div>
              {onDownloadPdf && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onDownloadPdf}
                  isLoading={isDownloading}
                >
                  <Download size={14} /> Download PDF
                </Button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '10px',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-gray-50)',
                fontSize: '12px',
              }}
            >
              <div>
                <div style={{ color: 'var(--color-text-secondary)' }}>Working Days</div>
                <strong>{payslip.attendance.total_working_days}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--color-text-secondary)' }}>Present</div>
                <strong>{payslip.attendance.present_days}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--color-text-secondary)' }}>Paid Leave</div>
                <strong>{payslip.attendance.paid_leave_days}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--color-text-secondary)' }}>LOP Days</div>
                <strong>
                  {payslip.attendance.lop_days}
                  {(payslip.attendance.lop_deduction ?? 0) > 0
                    ? ` (-${formatINR(payslip.attendance.lop_deduction!)})`
                    : ''}
                </strong>
              </div>
              {(payslip.attendance.overtime_minutes ?? 0) > 0 && (
                <div>
                  <div style={{ color: 'var(--color-text-secondary)' }}>Overtime</div>
                  <strong>
                    {(payslip.attendance.overtime_minutes! / 60).toFixed(1)}h (
                    {formatINR(payslip.attendance.overtime_pay ?? 0)})
                  </strong>
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '14px',
                }}
              >
                <h4 style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 700 }}>Earnings</h4>
                {payslip.earnings.map((row, idx) => (
                  <div
                    key={`${row.name}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '13px',
                      padding: '5px 0',
                      borderBottom: '1px solid var(--color-gray-100)',
                    }}
                  >
                    <span>{row.name}</span>
                    <span>{formatINR(row.calculated_value)}</span>
                  </div>
                ))}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 700,
                    paddingTop: '8px',
                    fontSize: '13px',
                  }}
                >
                  <span>Gross Pay</span>
                  <span>{formatINR(payslip.summary.gross)}</span>
                </div>
              </div>

              <div
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '14px',
                }}
              >
                <h4 style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 700 }}>
                  Deductions
                </h4>
                {payslip.deductions.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                    No deductions
                  </div>
                ) : (
                  payslip.deductions.map((row, idx) => (
                    <div
                      key={`${row.name}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '13px',
                        padding: '5px 0',
                        borderBottom: '1px solid var(--color-gray-100)',
                      }}
                    >
                      <span>{row.name}</span>
                      <span>{formatINR(row.calculated_value)}</span>
                    </div>
                  ))
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 700,
                    paddingTop: '8px',
                    fontSize: '13px',
                  }}
                >
                  <span>Total Deductions</span>
                  <span>{formatINR(payslip.summary.deductions_total)}</span>
                </div>
              </div>
            </div>

            {payslip.summary.reimbursement_total > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--color-success-50)',
                }}
              >
                <span>Reimbursements Included</span>
                <strong>+{formatINR(payslip.summary.reimbursement_total)}</strong>
              </div>
            )}

            {payslip.adjustments && payslip.adjustments.length > 0 && (
              <div
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  padding: '14px',
                }}
              >
                <h4 style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 700 }}>
                  Adjustments
                </h4>
                {payslip.adjustments.map((adj, idx) => (
                  <div
                    key={`${adj.type}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '13px',
                      padding: '5px 0',
                      borderBottom:
                        idx < payslip.adjustments.length - 1
                          ? '1px solid var(--color-gray-100)'
                          : 'none',
                    }}
                  >
                    <span>
                      {String(adj.type).toUpperCase()}
                      {adj.reason ? ` — ${adj.reason}` : ''}
                    </span>
                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          String(adj.type).toLowerCase() === 'deduction'
                            ? 'var(--color-error-700)'
                            : 'var(--color-success-700)',
                      }}
                    >
                      {String(adj.type).toLowerCase() === 'deduction' ? '-' : '+'}
                      {formatINR(adj.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: '8px',
                background: 'var(--tint)',
                border: '1px solid var(--color-primary-200)',
              }}
            >
              <span style={{ fontWeight: 700, color: 'var(--color-primary-purple)' }}>Net Pay</span>
              <span
                style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-primary-purple)' }}
              >
                {formatINR(payslip.summary.net)}
              </span>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
