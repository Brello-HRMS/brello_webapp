import { Search, X, Check } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { Button } from '../../../components/common/Button/Button';
import { DataTable } from '../../../components/common/DataTable/DataTable';
import { ErrorState } from '../../../components/common/ErrorState/ErrorState';
import { useLeaveRequests, useApproveLeaveRequest } from '../../../hooks/useLeaveRequests';
import { approveLeaveRequest } from '../../../api/leaveRequests';
import { showToast } from '../../ToastFeature/ShowToast';
import styles from '../styles/LeaveRequestsListView.module.scss';
import { type LeaveRequestItem, LeaveRequestStatus } from '../../../types/leaveRequest';
import { formatDays } from '../utils/formatDays';
import { useUndoLeaveDecision } from '../hooks/useUndoLeaveDecision';

import { RequestDetailsModal } from './RequestDetailsModal';

import type { ColumnDef } from '@tanstack/react-table';

type StatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL';

const STATUS_CHIPS: { value: StatusFilter; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
];

const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  [LeaveRequestStatus.DRAFT]: 'Draft',
  [LeaveRequestStatus.PENDING]: 'Pending',
  [LeaveRequestStatus.APPROVED]: 'Approved',
  [LeaveRequestStatus.REJECTED]: 'Rejected',
  [LeaveRequestStatus.CANCELLED]: 'Cancelled',
};

const formatRange = (from: string, to: string) => {
  const f = new Date(from).toLocaleDateString();
  const t = new Date(to).toLocaleDateString();
  return f === t ? f : `${f} - ${t}`;
};

export const LeaveRequestsListView: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [isBulkApproving, setIsBulkApproving] = useState(false);
  // Approvals in flight; hidden from the list until the request settles
  const [queuedIds, setQueuedIds] = useState<string[]>([]);
  const checkboxClickRef = useRef(false);

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useLeaveRequests({
    page: pagination.pageIndex + 1,
    limit: pagination.pageSize,
    search: searchTerm || undefined,
    ...(statusFilter !== 'ALL' ? { status: [statusFilter as LeaveRequestStatus] } : {}),
  });

  const { mutate: approveRequest } = useApproveLeaveRequest();
  const { undoAction } = useUndoLeaveDecision();

  const requests = useMemo(
    () => (response?.data || []).filter((r) => !queuedIds.includes(r.id)),
    [response, queuedIds],
  );
  const totalItems = response?.pagination?.total || 0;
  const hasFilters = !!searchTerm || statusFilter !== 'PENDING';

  const selectedPendingIds = Object.keys(rowSelection).filter(
    (id) =>
      rowSelection[id] &&
      requests.some((r) => r.id === id && r.status === LeaveRequestStatus.PENDING),
  );

  const resetPage = () => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
    setRowSelection({});
  };

  const openDetails = (id: string) => setSelectedRequestId(id);

  // Approve right away (never hold it back); the toast's Undo moves it back to
  // pending on the server within a short window.
  const queueApproval = (req: LeaveRequestItem) => {
    setQueuedIds((ids) => [...ids, req.id]);
    approveRequest(
      { id: req.id },
      {
        onSuccess: () =>
          showToast(`Leave approved for ${req.employee_name}`, 'success', undoAction([req.id])),
        onSettled: () => setQueuedIds((ids) => ids.filter((x) => x !== req.id)),
      },
    );
  };

  const handleBulkApprove = async () => {
    const ids = selectedPendingIds;
    if (ids.length === 0) return;
    setIsBulkApproving(true);
    const results = await Promise.allSettled(ids.map((id) => approveLeaveRequest(id)));
    setIsBulkApproving(false);
    setRowSelection({});
    queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
    queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });

    const failed = results.filter((r) => r.status === 'rejected').length;
    const ok = ids.length - failed;
    const approvedIds = ids.filter((_, i) => results[i].status === 'fulfilled');
    if (failed === 0) {
      showToast(
        `${ok} ${ok === 1 ? 'request' : 'requests'} approved`,
        'success',
        undoAction(approvedIds),
      );
    } else {
      showToast(
        `${ok} approved, ${failed} couldn't be approved — open them to see why`,
        ok > 0 ? 'warning' : 'error',
        undoAction(approvedIds),
      );
    }
  };

  const columns: ColumnDef<LeaveRequestItem>[] = [
    {
      header: 'Employee',
      accessorKey: 'employee_name',
      cell: ({ row }) => {
        const req = row.original;
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(req.employee_name)}&background=random`;
        return (
          <div className={styles.employeeCell}>
            <img src={avatarUrl} alt={req.employee_name} className={styles.avatar} />
            <div className={styles.info}>
              <span className={styles.name}>{req.employee_name}</span>
              <span className={styles.id}>
                ID: {req.employee_code || req.employee_id.slice(0, 8)}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'Leave type',
      accessorKey: 'leave_type_name',
      cell: ({ row }) => {
        const type = row.getValue('leave_type_name') as string;
        let typeClass = styles.casual;
        if (type.toLowerCase().includes('sick')) typeClass = styles.sick;
        if (type.toLowerCase().includes('lop') || type.toLowerCase().includes('without pay'))
          typeClass = styles.lop;
        return <span className={`${styles.typeBadge} ${typeClass}`}>{type}</span>;
      },
    },
    {
      header: 'Dates',
      id: 'dateRange',
      cell: ({ row }) => formatRange(row.original.from_date, row.original.to_date),
    },
    {
      header: 'Duration',
      accessorKey: 'total_days',
      cell: ({ row }) => (
        <span className={styles.italicText}>{formatDays(row.original.total_days)}</span>
      ),
    },
    {
      header: 'Submitted',
      accessorKey: 'submitted_at',
      cell: ({ row }) => {
        const dateStr = row.original.submitted_at;
        return dateStr ? new Date(dateStr).toLocaleString() : '—';
      },
    },
    {
      header: 'Action',
      id: 'action',
      cell: ({ row }) => {
        const req = row.original;
        if (req.status !== LeaveRequestStatus.PENDING) {
          const isApproved = req.status === LeaveRequestStatus.APPROVED;
          return (
            <span
              className={`${styles.statusBadge} ${isApproved ? styles.approved : styles.rejected}`}
            >
              {isApproved ? <Check size={14} /> : <X size={14} />}
              {STATUS_LABEL[req.status] ?? req.status}
            </span>
          );
        }

        return (
          <div className={styles.actionGroup} onClick={(e) => e.stopPropagation()}>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Reject leave for ${req.employee_name}`}
              onClick={() => openDetails(req.id)}
            >
              Reject
            </Button>
            <Button
              variant="primary"
              size="sm"
              aria-label={`Approve leave for ${req.employee_name}`}
              onClick={() => queueApproval(req)}
            >
              Approve
            </Button>
          </div>
        );
      },
    },
  ];

  const emptyMessage = hasFilters ? (
    <div className={styles.emptyState}>
      <span>No requests match these filters.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setSearchTerm('');
          setStatusFilter('PENDING');
          resetPage();
        }}
      >
        Clear filters
      </Button>
    </div>
  ) : (
    <div className={styles.emptyState}>
      <span>You&apos;re all caught up — no leave requests are waiting for approval.</span>
    </div>
  );

  return (
    <div className={styles.viewContainer}>
      <div className={styles.filterSection}>
        <div className={styles.leftFilters}>
          <div className={styles.chips} role="group" aria-label="Filter by status">
            {STATUS_CHIPS.map((chip) => (
              <button
                key={chip.value}
                type="button"
                className={`${styles.chip} ${statusFilter === chip.value ? styles.chipActive : ''}`}
                aria-pressed={statusFilter === chip.value}
                onClick={() => {
                  setStatusFilter(chip.value);
                  resetPage();
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className={styles.searchInputWrapper}>
            <Search size={18} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search employee name or ID..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                resetPage();
              }}
            />
          </div>
        </div>
      </div>

      {selectedPendingIds.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="Bulk actions">
          <span>{selectedPendingIds.length} selected</span>
          <div className={styles.bulkActions}>
            <Button variant="ghost" size="sm" onClick={() => setRowSelection({})}>
              Clear
            </Button>
            <Button size="sm" onClick={handleBulkApprove} isLoading={isBulkApproving}>
              Approve selected
            </Button>
          </div>
        </div>
      )}

      <div
        className={styles.tableCard}
        onClickCapture={(e) => {
          // Ticking a row checkbox shouldn't also open the request
          checkboxClickRef.current = !!(e.target as HTMLElement).closest(
            'label, input[type="checkbox"]',
          );
        }}
      >
        {isError ? (
          <ErrorState
            title="Couldn't load leave requests"
            onRetry={() => {
              void refetch();
            }}
          />
        ) : (
          <DataTable
            columns={columns}
            data={requests}
            rowIdField="id"
            isLoading={isLoading}
            pagination={pagination}
            onPaginationChange={(p) => {
              setPagination(p);
              setRowSelection({});
            }}
            manualPagination={true}
            pageCount={Math.ceil(totalItems / pagination.pageSize)}
            enableRowSelection={statusFilter === 'PENDING'}
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            onRowClick={(row) => {
              if (checkboxClickRef.current) {
                checkboxClickRef.current = false;
                return;
              }
              openDetails(row.id);
            }}
            emptyMessage={emptyMessage}
          />
        )}
      </div>

      <RequestDetailsModal
        key={selectedRequestId || 'none'}
        isOpen={!!selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        requestId={selectedRequestId}
      />
    </div>
  );
};
