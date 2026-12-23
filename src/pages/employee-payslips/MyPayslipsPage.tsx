import React, { useState } from 'react';
import { Download, Wallet } from 'lucide-react';
import { toast } from 'react-toastify';

import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Loader } from '../../components/common/Loader/Loader';
import { NoDataFound } from '../../components/common/NoDataFound/NoDataFound';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import * as payrollApi from '../../features/payroll/api/payrollApi';
import { PayslipPreviewModal } from '../../features/payroll/components/PayslipPreviewModal/PayslipPreviewModal';
import { PayrollStatusBadge } from '../../features/payroll/components/PayrollStatusBadge/PayrollStatusBadge';
import {
  useMyPayslipDetail,
  useMyPayslips,
  useMySalaryStructure,
} from '../../features/payroll/hooks/usePayrollRuns';
import { downloadFile, payslipFileName } from '../../features/payroll/utils/downloadFile';
import {
  formatPayPeriod,
  getPayslipDisplayStatus,
} from '../../features/payroll/utils/payrollStatus';
import { formatINR } from '../../utils/numberUtils';

import styles from './MyPayslipsPage.module.scss';

import type { MyPayslipSummary } from '../../features/payroll/types/payrollConfigTypes';

const MyPayslipsPage: React.FC = () => {
  const { data: payslips = [], isLoading, isError, refetch } = useMyPayslips();
  const { data: salaryStructure } = useMySalaryStructure();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data: detail, isLoading: isDetailLoading } = useMyPayslipDetail(selectedItemId);

  const latestPayslip = payslips[0];

  const handleDownloadPdf = async (
    payslip: Pick<MyPayslipSummary, 'item_id' | 'month' | 'year'>,
  ) => {
    try {
      setDownloadingId(payslip.item_id);
      const { url } = await payrollApi.getMyPayslipPdfUrl(payslip.item_id);
      await downloadFile(url, payslipFileName(formatPayPeriod(payslip.month, payslip.year)));
    } catch {
      toast.error('Failed to download payslip PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  const selectedPayslip = payslips.find((p) => p.item_id === selectedItemId);

  return (
    <div className={styles.page}>
      <PageHeader
        title="My payslips"
        titleExtra={<Wallet size={20} />}
        subtitle="Your monthly payslips. Click a month to see the full breakdown."
      />

      {isLoading ? (
        <div className={styles.loader}>
          <Loader size="md" />
        </div>
      ) : isError ? (
        <ErrorState title="Couldn't load your payslips" onRetry={() => void refetch()} />
      ) : payslips.length === 0 ? (
        <NoDataFound
          title="No payslips yet"
          description="Your payslip appears here once HR publishes the month's payroll."
        />
      ) : (
        <>
          <div className={styles.latestCard}>
            <div className={styles.latestInfo}>
              <span className={styles.cardLabel}>Latest payslip</span>
              <span className={styles.latestLine}>
                <strong>{formatPayPeriod(latestPayslip.month, latestPayslip.year)}</strong>
                <span className={styles.dot} aria-hidden>
                  ·
                </span>
                <span className={styles.cardValue}>{formatINR(latestPayslip.net)}</span>
                <span className={styles.netLabel}>net pay</span>
                <PayrollStatusBadge status={getPayslipDisplayStatus(latestPayslip.payout_status)} />
              </span>
              {salaryStructure && salaryStructure.ctc > 0 && (
                <span className={styles.ctcLine}>Annual CTC {formatINR(salaryStructure.ctc)}</span>
              )}
            </div>
            <Button
              isLoading={downloadingId === latestPayslip.item_id}
              onClick={() => void handleDownloadPdf(latestPayslip)}
            >
              {downloadingId !== latestPayslip.item_id && <Download size={15} />} Download
            </Button>
          </div>

          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Pay period</th>
                  <th>Gross pay</th>
                  <th>Deductions</th>
                  <th>Net pay</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {payslips.map((p) => {
                  const period = formatPayPeriod(p.month, p.year);
                  const open = () => setSelectedItemId(p.item_id);
                  return (
                    <tr
                      key={p.item_id}
                      className={styles.clickableRow}
                      onClick={open}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') open();
                      }}
                      tabIndex={0}
                      aria-label={`View ${period} payslip`}
                    >
                      <td>
                        <strong>{period}</strong>
                      </td>
                      <td>{formatINR(p.gross)}</td>
                      <td>{formatINR(p.deductions)}</td>
                      <td>
                        <strong>{formatINR(p.net)}</strong>
                      </td>
                      <td>
                        <PayrollStatusBadge status={getPayslipDisplayStatus(p.payout_status)} />
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Download ${period} payslip`}
                          isLoading={downloadingId === p.item_id}
                          onClick={() => void handleDownloadPdf(p)}
                        >
                          {downloadingId !== p.item_id && <Download size={14} />}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <PayslipPreviewModal
        isOpen={!!selectedItemId}
        onClose={() => setSelectedItemId(null)}
        payslip={detail}
        isLoading={isDetailLoading}
        onDownloadPdf={selectedPayslip ? () => void handleDownloadPdf(selectedPayslip) : undefined}
        isDownloading={!!selectedItemId && downloadingId === selectedItemId}
      />
    </div>
  );
};

export default MyPayslipsPage;
