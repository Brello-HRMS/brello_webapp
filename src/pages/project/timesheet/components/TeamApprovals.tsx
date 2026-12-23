import React, { useMemo, useState } from 'react';
import moment from 'moment';
import { useQueryClient } from '@tanstack/react-query';

import { Select } from '../../../../components/ui/Select/Select';
import { Input } from '../../../../components/ui/Input/Input';
import { Button } from '../../../../components/common/Button/Button';
import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { Loader } from '../../../../components/common/Loader/Loader';
import { showToast } from '../../../../features/ToastFeature/ShowToast';
import { approveTimesheetEntry } from '../../../../features/project/api/timesheet';
import {
  useAdminTimesheetEntries,
  useApproveTimesheet,
  useRejectTimesheet,
} from '../../../../features/project/hooks/useAdminTimesheets';
import {
  isPendingTimesheetStatus,
  timesheetStatusLabel,
  timesheetStatusTone,
} from '../../../../features/project/utils/timesheetStatus';
import styles from '../TimesheetPage.module.scss';

import type { AdminTimesheetEntry } from '../../../../features/project/types/timesheetType';

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending approval' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All statuses' },
];

interface TeamApprovalsProps {
  searchQuery: string;
  projectId?: string;
  fromDate?: string;
  toDate?: string;
}

/** Team timesheet entries with inline and bulk approve / reject. */
export const TeamApprovals: React.FC<TeamApprovalsProps> = ({
  searchQuery,
  projectId,
  fromDate,
  toDate,
}) => {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [rejectEntryId, setRejectEntryId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isBulkApproving, setIsBulkApproving] = useState(false);
  const queryClient = useQueryClient();

  const baseParams = {
    project_id: projectId || undefined,
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
    limit: 50,
  };
  const isPendingFilter = statusFilter === 'PENDING';
  // "Pending approval" covers two API statuses, so fetch both and merge.
  const primary = useAdminTimesheetEntries(
    {
      ...baseParams,
      status: isPendingFilter ? 'SUBMITTED' : statusFilter === 'ALL' ? undefined : statusFilter,
    },
    true,
  );
  const secondary = useAdminTimesheetEntries(
    { ...baseParams, status: 'PENDING_APPROVAL' },
    isPendingFilter,
  );
  const { mutate: approveEntry, isPending: isApproving } = useApproveTimesheet();
  const { mutate: rejectEntry, isPending: isRejecting } = useRejectTimesheet();

  const items = useMemo(() => {
    const all: AdminTimesheetEntry[] = [
      ...(primary.data?.data?.items ?? []),
      ...(isPendingFilter ? (secondary.data?.data?.items ?? []) : []),
    ];
    const seen = new Set<string>();
    const unique = all.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
    const q = searchQuery.trim().toLowerCase();
    return q
      ? unique.filter(
          (item) =>
            item.employee_name.toLowerCase().includes(q) ||
            item.project_name.toLowerCase().includes(q) ||
            item.task_description.toLowerCase().includes(q),
        )
      : unique;
  }, [primary.data, secondary.data, isPendingFilter, searchQuery]);

  const reviewable = items.filter((i) => isPendingTimesheetStatus(i.submission_status));
  const selectedIds = reviewable.filter((i) => selected[i.id]).map((i) => i.id);
  const allSelected = reviewable.length > 0 && selectedIds.length === reviewable.length;
  const busy = isApproving || isRejecting || isBulkApproving;

  const approveSelected = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkApproving(true);
    const results = await Promise.allSettled(selectedIds.map((id) => approveTimesheetEntry(id)));
    setIsBulkApproving(false);
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.length - ok;
    setSelected({});
    void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
    void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
    void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
    if (failed === 0) {
      showToast(`Approved ${ok} ${ok === 1 ? 'entry' : 'entries'}`, 'success');
    } else {
      showToast(
        `Approved ${ok} of ${results.length}. ${failed} could not be approved — try them again.`,
        ok > 0 ? 'warning' : 'error',
      );
    }
  };

  const isLoading = primary.isLoading || (isPendingFilter && secondary.isLoading);

  return (
    <div className={styles.approvalsCard}>
      <div className={styles.approvalsHeader}>
        <h3 className={styles.approvalsTitle}>Team timesheets</h3>
        <div className={styles.approvalsToolbar}>
          {selectedIds.length > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={approveSelected}
              isLoading={isBulkApproving}
              disabled={busy}
            >
              Approve selected ({selectedIds.length})
            </Button>
          )}
          <div className={styles.approvalsFilter}>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setSelected({});
              }}
              options={STATUS_OPTIONS}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.approvalsLoading}>
          <Loader size="sm" />
        </div>
      ) : items.length === 0 ? (
        <div className={styles.approvalsEmpty}>
          {isPendingFilter && !searchQuery
            ? 'Nothing to approve — you are all caught up.'
            : 'No timesheet entries match these filters.'}
        </div>
      ) : (
        <div className={styles.approvalsTableWrap}>
          <table className={styles.approvalsTable}>
            <thead>
              <tr>
                <th className={styles.checkboxCell}>
                  <input
                    type="checkbox"
                    aria-label="Select all pending entries"
                    checked={allSelected}
                    disabled={reviewable.length === 0}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? Object.fromEntries(reviewable.map((i) => [i.id, true]))
                          : {},
                      )
                    }
                  />
                </th>
                <th>Employee</th>
                <th>Project</th>
                <th>Date</th>
                <th>Hours</th>
                <th>Task</th>
                <th>Status</th>
                <th className={styles.textRight}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isReviewable = isPendingTimesheetStatus(item.submission_status);
                return (
                  <tr key={item.id}>
                    <td className={styles.checkboxCell}>
                      {isReviewable && (
                        <input
                          type="checkbox"
                          aria-label={`Select entry by ${item.employee_name}`}
                          checked={!!selected[item.id]}
                          onChange={(e) =>
                            setSelected((prev) => ({ ...prev, [item.id]: e.target.checked }))
                          }
                        />
                      )}
                    </td>
                    <td className={styles.approvalsEmployee}>{item.employee_name}</td>
                    <td>{item.project_name}</td>
                    <td>{moment(item.entry_date).format('D MMM YYYY')}</td>
                    <td>{item.worked_hours}</td>
                    <td className={styles.approvalsTask}>{item.task_description}</td>
                    <td>
                      <span
                        className={`${styles.statusPill} ${
                          styles[`status_${timesheetStatusTone(item.submission_status)}`]
                        }`}
                      >
                        {timesheetStatusLabel(item.submission_status)}
                      </span>
                    </td>
                    <td className={styles.textRight}>
                      {isReviewable ? (
                        <div className={styles.approvalsActions}>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => approveEntry(item.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              setRejectEntryId(item.id);
                              setRejectReason('');
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className={styles.approvalsMuted}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <WarningModal
        isOpen={!!rejectEntryId}
        onClose={() => {
          setRejectEntryId(null);
          setRejectReason('');
        }}
        title="Reject timesheet entry?"
        description={
          <div>
            <p style={{ marginBottom: '0.75rem' }}>
              Add a reason so the employee can correct it and resubmit.
            </p>
            <Input
              placeholder="Reason (optional)"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
        }
        actionLabel="Reject"
        actionVariant="danger"
        isActionLoading={isRejecting}
        onAction={() => {
          if (!rejectEntryId) return;
          rejectEntry(
            { id: rejectEntryId, reason: rejectReason.trim() || undefined },
            {
              onSuccess: () => {
                setRejectEntryId(null);
                setRejectReason('');
              },
            },
          );
        }}
      />
    </div>
  );
};
