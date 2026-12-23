import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';

import { Dialog, Button } from '../../../components/common';
import { Loader } from '../../../components/common/Loader/Loader';
import styles from '../styles/RequestDetailsModal.module.scss';
import {
  useLeaveRequestDetails,
  useApproveLeaveRequest,
  useRejectLeaveRequest,
} from '../../../hooks/useLeaveRequests';
import { getLeaveRequests } from '../../../api/leaveRequests';
import { useEmployeeLeaveBalance } from '../../../hooks/useLeaveBalances';
import { LeaveRequestStatus } from '../../../types/leaveRequest';
import { formatDays } from '../utils/formatDays';
import { useUndoLeaveDecision } from '../hooks/useUndoLeaveDecision';
import { showToast } from '../../ToastFeature/ShowToast';

const rejectFormSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(1, 'Please provide a rejection reason')
    .max(500, 'Reason must be at most 500 characters'),
});

type RejectFormData = z.infer<typeof rejectFormSchema>;

interface RequestDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestId: string | null;
}

export const RequestDetailsModal: React.FC<RequestDetailsModalProps> = ({
  isOpen,
  onClose,
  requestId,
}) => {
  const {
    register,
    getValues,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<RejectFormData>({
    resolver: zodResolver(rejectFormSchema),
    defaultValues: { comment: '' },
  });
  const { data: request, isLoading: isFetching } = useLeaveRequestDetails(
    requestId || '',
    !!requestId && isOpen,
  );
  const isPendingRequest = request?.status === LeaveRequestStatus.PENDING;
  const { data: employeeBalance } = useEmployeeLeaveBalance(
    isPendingRequest ? request.employee_id : '',
  );
  const overlapQuery = isPendingRequest
    ? {
        status: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING],
        from_date: request.from_date.slice(0, 10),
        to_date: request.to_date.slice(0, 10),
        page: 1,
        limit: 20,
      }
    : undefined;
  const { data: overlapping } = useQuery({
    queryKey: ['leaveRequests', 'overlapping', overlapQuery],
    queryFn: () => getLeaveRequests(overlapQuery),
    enabled: !!overlapQuery,
  });
  const { mutate: approveRequest, isPending: isApproving } = useApproveLeaveRequest();
  const { mutate: rejectRequest, isPending: isRejecting } = useRejectLeaveRequest();
  const { undoAction } = useUndoLeaveDecision();

  if (!isOpen) return null;

  // available_days already excludes pending requests, so it is the balance once this is approved
  const typeBalance = isPendingRequest
    ? employeeBalance?.balances?.find?.((b) => b.leave_type_id === request.leave_type.id)
    : undefined;
  const balanceAfter = typeBalance
    ? typeBalance.is_unlimited
      ? 'Unlimited'
      : formatDays(typeBalance.available_days ?? 0)
    : null;
  const othersOff = Array.isArray(overlapping?.data)
    ? overlapping.data.filter((r) => r.id !== request?.id && r.employee_id !== request?.employee_id)
    : [];

  const handleApprove = () => {
    if (!requestId) return;
    clearErrors('comment');
    const trimmed = getValues('comment').trim();
    approveRequest(
      { id: requestId, comment: trimmed || undefined },
      {
        onSuccess: () => {
          showToast('Leave approved', 'success', undoAction([requestId]));
          onClose();
        },
      },
    );
  };

  const handleReject = handleSubmit((data) => {
    if (!requestId) return;
    rejectRequest(
      { id: requestId, rejection_reason: data.comment },
      {
        onSuccess: () => {
          showToast('Leave rejected', 'success', undoAction([requestId]));
          onClose();
        },
      },
    );
  });

  const isLoading = isApproving || isRejecting;

  const actions =
    request?.status === LeaveRequestStatus.PENDING ? (
      <div className={styles.modalFooter}>
        <Button
          variant="secondary"
          onClick={handleReject}
          disabled={isLoading || isFetching}
          className={styles.rejectBtn}
        >
          Reject request
        </Button>
        <Button
          variant="primary"
          onClick={handleApprove}
          isLoading={isLoading}
          disabled={isFetching}
          className={styles.approveBtn}
        >
          Approve leave
        </Button>
      </div>
    ) : null;

  return (
    <Dialog
      title="Request details"
      open={isOpen}
      onClose={onClose}
      actions={actions}
      maxWidth="500px"
      position="right"
    >
      {isFetching ? (
        <div className={styles.stateBox}>
          <Loader size="sm" />
        </div>
      ) : !request ? (
        <div className={styles.stateBox}>No request found</div>
      ) : (
        <div className={styles.modalBody} style={{ maxHeight: '100%', overflowY: 'auto' }}>
          <div className={styles.empProfileCard}>
            <img
              src={`https://ui-avatars.com/api/?name=${encodeURIComponent(request.employee_name)}&background=random`}
              alt={request.employee_name}
              className={styles.largeAvatar}
            />
            <div className={styles.profileInfo}>
              <span className={styles.name}>{request.employee_name}</span>
              <span className={styles.role}>Employee</span>
              <span className={styles.deptBadge}>{request.department_name || 'N/A'}</span>
            </div>
          </div>

          <div className={styles.section}>
            <span className={styles.sectionTitle}>Leave information</span>
            <div className={styles.infoGrid}>
              <div className={styles.infoItem}>
                <label>Leave type</label>
                <div className={styles.box}>{request.leave_type.name}</div>
              </div>
              <div className={styles.infoItem}>
                <label>Total days</label>
                <div className={styles.box}>{formatDays(request.total_days)}</div>
              </div>
              <div className={styles.infoItem}>
                <label>From</label>
                <div className={styles.box}>{new Date(request.from_date).toLocaleDateString()}</div>
              </div>
              <div className={styles.infoItem}>
                <label>To</label>
                <div className={styles.box}>{new Date(request.to_date).toLocaleDateString()}</div>
              </div>
            </div>
          </div>

          {isPendingRequest && (
            <div className={styles.section}>
              <span className={styles.sectionTitle}>Before you decide</span>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <label>Balance after approval</label>
                  <div className={styles.box}>{balanceAfter ?? '—'}</div>
                </div>
                <div className={styles.infoItem}>
                  <label>Others off on these dates</label>
                  <div className={styles.box}>
                    {othersOff.length === 0 ? 'No one' : `${othersOff.length}`}
                  </div>
                </div>
              </div>
              {othersOff.length > 0 && (
                <ul className={styles.othersList}>
                  {othersOff.map((r) => (
                    <li key={r.id}>
                      <span>{r.employee_name}</span>
                      <span className={styles.othersMeta}>
                        {r.department_name ? `${r.department_name} · ` : ''}
                        {new Date(r.from_date).toLocaleDateString()}
                        {r.from_date !== r.to_date
                          ? ` - ${new Date(r.to_date).toLocaleDateString()}`
                          : ''}
                        {r.status === LeaveRequestStatus.PENDING ? ' · pending' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className={styles.section}>
            <span className={styles.sectionTitle}>Reason</span>
            <div className={styles.reasonBox}>{request.reason || 'No reason provided.'}</div>
          </div>

          {request.status === LeaveRequestStatus.PENDING && (
            <div className={styles.reviewNotes}>
              <label>Note to employee (required to reject)</label>
              <textarea
                placeholder="Add a comment or note for the employee..."
                {...register('comment')}
              />
              {errors.comment?.message && (
                <span className={styles.fieldError}>{errors.comment.message}</span>
              )}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
};
