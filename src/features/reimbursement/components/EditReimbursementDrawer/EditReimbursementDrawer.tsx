import React, { useState } from 'react';
import { FileText, Download } from 'lucide-react';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { TextArea } from '../../../../components/ui/TextArea/TextArea';
import { Button } from '../../../../components/common/Button/Button';
import { useReimbursementReview } from '../../hooks/useReimbursementReview';
import { ReimbursementStatus } from '../../types/reimbursementTypes';
import { isAwaitingDecision, isAwaitingPayment } from '../../utils/statusFilters';
import { getInitials } from '../../../../utils/stringUtils';
import { formatINR } from '../../../../utils/numberUtils';
import { resolveAssetUrl } from '../../../../utils/assetUrl';

import styles from './EditReimbursementDrawer.module.scss';

import type { Reimbursement } from '../../types/reimbursementTypes';

interface EditReimbursementDrawerProps {
  reimbursement: Reimbursement | null;
  onClose: () => void;
  /** Hide approve / reject / mark paid for viewers without edit access */
  readOnly?: boolean;
}

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const statusText = (r: Reimbursement) => {
  if (r.is_paid) return `Paid on ${formatDate(r.paid_at)}`;
  if (r.reimb_status === ReimbursementStatus.APPROVED) return 'Approved, waiting for payment';
  if (r.reimb_status === ReimbursementStatus.REJECTED) return 'Rejected';
  return 'Waiting for your decision';
};

/**
 * Review drawer: shows the claim and the one action that fits its state
 * (Approve / Reject while pending, Mark paid once approved).
 */
export const EditReimbursementDrawer: React.FC<EditReimbursementDrawerProps> = ({
  reimbursement,
  onClose,
  readOnly = false,
}) => {
  const { approve, reject, markPaid, pendingAction, isWorking } = useReimbursementReview();
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  // Start fresh whenever a different claim is opened
  const [shownId, setShownId] = useState(reimbursement?.id);
  if (shownId !== reimbursement?.id) {
    setShownId(reimbursement?.id);
    setIsRejecting(false);
    setReason('');
    setReasonError('');
  }

  const handle = async (fn: () => Promise<{ failed: number }>) => {
    const { failed } = await fn();
    if (failed === 0) onClose();
  };

  const handleConfirmReject = () => {
    if (!reimbursement) return;
    if (!reason.trim()) {
      setReasonError('Add a reason so the employee knows what to fix');
      return;
    }
    void handle(() => reject([reimbursement], reason.trim()));
  };

  const renderActions = () => {
    if (!reimbursement || readOnly) {
      return (
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      );
    }
    if (isAwaitingDecision(reimbursement)) {
      if (isRejecting) {
        return (
          <>
            <Button variant="secondary" onClick={() => setIsRejecting(false)} disabled={isWorking}>
              Back
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmReject}
              isLoading={pendingAction === 'reject'}
              disabled={isWorking}
            >
              Reject claim
            </Button>
          </>
        );
      }
      return (
        <>
          <Button variant="secondary" onClick={() => setIsRejecting(true)} disabled={isWorking}>
            Reject
          </Button>
          <Button
            variant="primary"
            onClick={() => void handle(() => approve([reimbursement]))}
            isLoading={pendingAction === 'approve'}
            disabled={isWorking}
          >
            Approve
          </Button>
        </>
      );
    }
    if (isAwaitingPayment(reimbursement)) {
      return (
        <>
          <Button variant="secondary" onClick={onClose} disabled={isWorking}>
            Close
          </Button>
          <Button
            variant="primary"
            onClick={() => void handle(() => markPaid([reimbursement]))}
            isLoading={pendingAction === 'markPaid'}
            disabled={isWorking}
          >
            Mark paid
          </Button>
        </>
      );
    }
    return (
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
    );
  };

  const employee = reimbursement?.employee;
  const employeeName = employee?.name ?? '—';

  return (
    <Dialog
      title="Review reimbursement"
      open={!!reimbursement}
      onClose={onClose}
      maxWidth="480px"
      position="right"
      actions={<div className={styles.footer}>{renderActions()}</div>}
    >
      {reimbursement && (
        <div className={styles.body}>
          <div className={styles.employeeHeader}>
            <div className={styles.avatar}>{getInitials(employeeName)}</div>
            <div className={styles.employeeInfo}>
              <span className={styles.employeeName}>{employeeName}</span>
              {employee?.employee_code && (
                <span className={styles.employeeCode}>ID: {employee.employee_code}</span>
              )}
            </div>
          </div>

          <div className={styles.section}>
            <span className={styles.sectionLabel}>Title</span>
            <span className={styles.fieldValue}>{reimbursement.title}</span>
          </div>

          {reimbursement.expense_description && (
            <div className={styles.section}>
              <span className={styles.sectionLabel}>Description</span>
              <span className={styles.fieldValue}>{reimbursement.expense_description}</span>
            </div>
          )}

          <div className={styles.row}>
            <div className={styles.section}>
              <span className={styles.sectionLabel}>Expense date</span>
              <span className={styles.fieldValue}>{formatDate(reimbursement.expense_date)}</span>
            </div>
            <div className={styles.section}>
              <span className={styles.sectionLabel}>Amount</span>
              <span className={styles.fieldValue}>{formatINR(reimbursement.amount)}</span>
            </div>
          </div>

          <div className={styles.section}>
            <span className={styles.sectionLabel}>
              Receipts ({reimbursement.attachments?.length ?? 0})
            </span>
            {reimbursement.attachments?.length > 0 ? (
              <div className={styles.attachmentList}>
                {reimbursement.attachments.map((att) => (
                  <div key={att.id} className={styles.attachmentItem}>
                    <FileText size={14} className={styles.attachmentIcon} aria-hidden />
                    <span className={styles.attachmentName}>
                      {att.original_name ?? att.document_id}
                    </span>
                    {att.url && (
                      <a
                        href={resolveAssetUrl(att.url) ?? att.url}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.attachmentAction}
                        title="Open receipt"
                        aria-label={`Open ${att.original_name ?? 'receipt'}`}
                      >
                        <Download size={14} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className={styles.fieldLabel}>No receipts attached</span>
            )}
          </div>

          <hr className={styles.divider} />

          <div className={styles.section}>
            <span className={styles.sectionLabel}>Status</span>
            <span className={styles.fieldValue}>{statusText(reimbursement)}</span>
            {reimbursement.reimb_status === ReimbursementStatus.REJECTED &&
              reimbursement.rejection_reason && (
                <span className={styles.fieldLabel}>Reason: {reimbursement.rejection_reason}</span>
              )}
          </div>

          {isRejecting && (
            <div>
              <TextArea
                label="Reason for rejecting"
                required
                autoFocus
                rows={3}
                placeholder="e.g. Receipt is missing the GST number"
                value={reason}
                error={reasonError}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError('');
                }}
              />
              <p className={styles.rejectionNote}>The employee will see this reason.</p>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
};

/** Preferred name: the drawer is for reviewing a claim, not editing it. */
export const ReviewReimbursementDrawer = EditReimbursementDrawer;
