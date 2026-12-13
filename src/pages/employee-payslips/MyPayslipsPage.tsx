import React, { useMemo, useState } from 'react';
import { Download, Eye, Loader2, Wallet } from 'lucide-react';
import { toast } from 'react-toastify';

import { Button } from '../../components/common/Button/Button';
import { NoDataFound } from '../../components/common/NoDataFound/NoDataFound';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import * as payrollApi from '../../features/payroll/api/payrollApi';
import { PayslipPreviewModal } from '../../features/payroll/components/PayslipPreviewModal/PayslipPreviewModal';
import {
  useMyPayslipDetail,
  useMyPayslips,
  useMySalaryStructure,
} from '../../features/payroll/hooks/usePayrollRuns';
import { apiClient } from '../../lib/axios';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { formatINR } from '../../utils/numberUtils';

import styles from './MyPayslipsPage.module.scss';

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

const MyPayslipsPage: React.FC = () => {
  const { data: payslips = [], isLoading, isError } = useMyPayslips();
  const { data: salaryStructure } = useMySalaryStructure();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data: detail, isLoading: isDetailLoading } = useMyPayslipDetail(selectedItemId);

  const latestPayslip = useMemo(() => payslips[0], [payslips]);

  const handleDownloadPdf = async (itemId: string) => {
    try {
      setDownloadingId(itemId);
      const { url } = await payrollApi.getMyPayslipPdfUrl(itemId);
      if (url.startsWith('/api/v1/')) {
        const blobRes = await apiClient.get(url.replace(/^\/api\/v1/, ''), {
          responseType: 'blob',
        });
        const blob =
          blobRes instanceof Blob
            ? blobRes
            : new Blob([blobRes as unknown as BlobPart], { type: 'application/pdf' });
        const objectUrl = URL.createObjectURL(blob);
        window.open(objectUrl, '_blank', 'noopener,noreferrer');
      } else {
        const resolved = resolveAssetUrl(url) ?? url;
        window.open(resolved, '_blank', 'noopener,noreferrer');
      }
    } catch {
      toast.error('Failed to generate payslip PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="My Payslips & Salary"
        titleExtra={<Wallet size={20} />}
        subtitle="View your salary structure, monthly breakdowns, and download finalized payslip PDFs."
      />

      {salaryStructure && (
        <div className={styles.summaryGrid} style={{ marginBottom: '1.25rem' }}>
          <div className={styles.card}>
            <div className={styles.cardLabel}>Annual CTC</div>
            <div className={styles.cardValue}>{formatINR(salaryStructure.ctc ?? 0)}</div>
          </div>
          <div className={styles.card}>
            <div className={styles.cardLabel}>Monthly CTC</div>
            <div className={styles.cardValue}>
              {formatINR(Math.round((salaryStructure.ctc ?? 0) / 12))}
            </div>
          </div>
          <div className={styles.card}>
            <div className={styles.cardLabel}>Effective From</div>
            <div className={styles.cardValue}>
              {salaryStructure.effective_from
                ? new Date(salaryStructure.effective_from).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : '—'}
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className={styles.loader}>
          <Loader2 size={28} className={styles.spin} />
        </div>
      ) : isError ? (
        <NoDataFound
          title="Unable to Load Payslips"
          description="Something went wrong while fetching your payslips. Please refresh or try again later."
        />
      ) : payslips.length === 0 ? (
        <NoDataFound
          title="No Payslips Yet"
          description="Your finalized monthly payslips will appear here once payroll is locked by HR."
        />
      ) : (
        <>
          <div className={styles.summaryGrid}>
            <div className={styles.card}>
              <div className={styles.cardLabel}>Latest Net Pay</div>
              <div className={styles.cardValue}>{formatINR(latestPayslip.net)}</div>
            </div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>Latest Period</div>
              <div className={styles.cardValue}>
                {MONTH_NAMES[latestPayslip.month ?? ''] ?? latestPayslip.month?.toUpperCase()}{' '}
                {latestPayslip.year}
              </div>
            </div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>Total Payslips</div>
              <div className={styles.cardValue}>{payslips.length}</div>
            </div>
          </div>

          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Pay Period</th>
                  <th>Gross Pay</th>
                  <th>Deductions</th>
                  <th>Net Pay</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payslips.map((p) => (
                  <tr key={p.item_id}>
                    <td>
                      <strong>
                        {MONTH_NAMES[p.month ?? ''] ?? p.month?.toUpperCase()} {p.year}
                      </strong>
                    </td>
                    <td>{formatINR(p.gross)}</td>
                    <td>{formatINR(p.deductions)}</td>
                    <td>
                      <strong>{formatINR(p.net)}</strong>
                    </td>
                    <td>
                      <span
                        className={
                          p.payout_status === 'paid' ? styles.badgePaid : styles.badgePending
                        }
                      >
                        {p.payout_status === 'paid' ? 'Paid' : 'Finalized'}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedItemId(p.item_id)}
                        >
                          <Eye size={14} /> View
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={downloadingId === p.item_id}
                          onClick={() => handleDownloadPdf(p.item_id)}
                        >
                          <Download size={14} /> PDF
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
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
        onDownloadPdf={selectedItemId ? () => handleDownloadPdf(selectedItemId) : undefined}
        isDownloading={!!selectedItemId && downloadingId === selectedItemId}
      />
    </div>
  );
};

export default MyPayslipsPage;
