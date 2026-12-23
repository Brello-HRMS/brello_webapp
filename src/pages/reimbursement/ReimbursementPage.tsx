import React, { useState, useMemo, useCallback } from 'react';
import { Check, Wallet, X } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { Button, ErrorState, ListControls, WarningModal } from '../../components/common';
import { useDebounce } from '../../hooks/useDebounce';
import { useAllReimbursements } from '../../features/reimbursement/hooks/useAdminReimbursement';
import { useReimbursementReview } from '../../features/reimbursement/hooks/useReimbursementReview';
import { adminReimbursementColumns } from '../../features/reimbursement/columns/adminReimbursementColumns';
import { ReviewReimbursementDrawer } from '../../features/reimbursement/components/EditReimbursementDrawer/EditReimbursementDrawer';
import { RejectReimbursementModal } from '../../features/reimbursement/components/RejectReimbursementModal/RejectReimbursementModal';
import { StatusFilterChips } from '../../features/reimbursement/components/StatusFilterChips/StatusFilterChips';
import {
  filterToQuery,
  isAwaitingDecision,
  isAwaitingPayment,
  type ReimbursementFilterKey,
} from '../../features/reimbursement/utils/statusFilters';
import { formatINR } from '../../utils/numberUtils';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './ReimbursementPage.module.scss';

import type { Reimbursement } from '../../features/reimbursement/types/reimbursementTypes';

const EMPTY_TEXT: Record<ReimbursementFilterKey, string> = {
  pending: 'No claims waiting for approval. You’re all caught up.',
  approved_unpaid: 'No approved claims waiting for payment.',
  paid: 'No paid claims yet.',
  rejected: 'No rejected claims.',
  all: 'No reimbursement claims yet. Claims appear here when employees submit them.',
};

type BulkConfirm = { kind: 'approve' | 'markPaid'; items: Reimbursement[] } | null;

const ReimbursementPage: React.FC = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [filter, setFilter] = useState<ReimbursementFilterKey>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReimbursement, setSelectedReimbursement] = useState<Reimbursement | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectTargets, setRejectTargets] = useState<Reimbursement[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<BulkConfirm>(null);
  const debouncedSearch = useDebounce(searchQuery, 300);

  const queryParams = useMemo(
    () => ({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      ...filterToQuery(filter),
    }),
    [pagination, filter],
  );

  const { items, isLoading, error, refetch, pagination: meta } = useAllReimbursements(queryParams);
  const { hasEditAccess } = useModuleAccess(ModuleCode.REIMBURSEMENT);
  const { approve, reject, markPaid, pendingAction, isWorking } = useReimbursementReview();

  // The list API has no text search, so this narrows the rows already loaded
  const filteredItems = useMemo(() => {
    if (!debouncedSearch) return items;
    const lower = debouncedSearch.toLowerCase();
    return items.filter(
      (r) =>
        r.employee?.name?.toLowerCase().includes(lower) ||
        r.employee?.employee_code?.toLowerCase().includes(lower) ||
        r.title.toLowerCase().includes(lower),
    );
  }, [items, debouncedSearch]);

  const selectedItems = useMemo(
    () => filteredItems.filter((r) => selectedIds.has(r.id)),
    [filteredItems, selectedIds],
  );
  const selectedPending = selectedItems.filter(isAwaitingDecision);
  const selectedUnpaid = selectedItems.filter(isAwaitingPayment);
  const selectable = useMemo(
    () => filteredItems.filter((r) => isAwaitingDecision(r) || isAwaitingPayment(r)),
    [filteredItems],
  );

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const allSelected = selectable.length > 0 && selectable.every((r) => selectedIds.has(r.id));
  const toggleAll = useCallback(() => {
    setSelectedIds(allSelected ? new Set() : new Set(selectable.map((r) => r.id)));
  }, [allSelected, selectable]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const columns = useMemo(
    () =>
      adminReimbursementColumns(
        hasEditAccess
          ? {
              onApprove: (r) => void approve([r]),
              onReject: (r) => setRejectTargets([r]),
              onMarkPaid: (r) => void markPaid([r]),
              selection: {
                selectedIds,
                toggle,
                toggleAll,
                allSelected,
                someSelected: selectedItems.length > 0,
              },
            }
          : {},
      ),
    [hasEditAccess, approve, markPaid, selectedIds, selectedItems, toggle, toggleAll, allSelected],
  );

  const handleConfirmReject = async (reason: string) => {
    await reject(rejectTargets, reason);
    setRejectTargets([]);
    clearSelection();
  };

  const handleConfirmBulk = async () => {
    if (!bulkConfirm) return;
    if (bulkConfirm.kind === 'approve') await approve(bulkConfirm.items);
    else await markPaid(bulkConfirm.items);
    setBulkConfirm(null);
    clearSelection();
  };

  const handleFilterChange = (key: ReimbursementFilterKey) => {
    setFilter(key);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
    clearSelection();
  };

  // Selection only applies to the rows on screen
  const handlePaginationChange = (next: { pageIndex: number; pageSize: number }) => {
    setPagination(next);
    clearSelection();
  };

  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const bulkTotal = bulkConfirm ? bulkConfirm.items.reduce((sum, r) => sum + r.amount, 0) : 0;

  const emptyMessage = debouncedSearch ? (
    <div className={styles.empty}>
      <p>No claims on this page match “{debouncedSearch}”.</p>
      <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
        Clear search
      </Button>
    </div>
  ) : (
    <div className={styles.empty}>
      <p>{EMPTY_TEXT[filter]}</p>
      {filter !== 'all' && (
        <Button variant="secondary" size="sm" onClick={() => handleFilterChange('all')}>
          Show all claims
        </Button>
      )}
    </div>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Reimbursements"
        subtitle="Review, approve and pay employee expense claims."
      />

      <div className={styles.toolbar}>
        <StatusFilterChips value={filter} onChange={handleFilterChange} />
        <ListControls
          searchPlaceholder="Filter this page by name, ID or title"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showFilters={false}
          showSort={false}
          showViewSwitcher={false}
        />
      </div>

      {hasEditAccess && selectedItems.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="Bulk actions">
          <span className={styles.bulkCount}>{selectedItems.length} selected</span>
          {selectedPending.length > 0 && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRejectTargets(selectedPending)}
                disabled={isWorking}
              >
                <X size={14} aria-hidden /> Reject {selectedPending.length}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setBulkConfirm({ kind: 'approve', items: selectedPending })}
                disabled={isWorking}
              >
                <Check size={14} aria-hidden /> Approve {selectedPending.length}
              </Button>
            </>
          )}
          {selectedUnpaid.length > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setBulkConfirm({ kind: 'markPaid', items: selectedUnpaid })}
              disabled={isWorking}
            >
              <Wallet size={14} aria-hidden /> Mark {selectedUnpaid.length} paid
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={clearSelection}>
            Clear
          </Button>
        </div>
      )}

      {error ? (
        <ErrorState
          title="Couldn't load reimbursements"
          onRetry={() => {
            void refetch();
          }}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredItems}
          rowIdField="id"
          isLoading={isLoading}
          onRowClick={setSelectedReimbursement}
          emptyMessage={emptyMessage}
          pagination={pagination}
          onPaginationChange={handlePaginationChange}
          pageCount={pageCount}
          manualPagination
        />
      )}

      <ReviewReimbursementDrawer
        reimbursement={selectedReimbursement}
        onClose={() => setSelectedReimbursement(null)}
        readOnly={!hasEditAccess}
      />

      <RejectReimbursementModal
        open={rejectTargets.length > 0}
        count={rejectTargets.length}
        isSubmitting={pendingAction === 'reject'}
        onClose={() => setRejectTargets([])}
        onConfirm={(reason) => void handleConfirmReject(reason)}
      />

      <WarningModal
        isOpen={!!bulkConfirm}
        onClose={() => setBulkConfirm(null)}
        title={
          bulkConfirm?.kind === 'approve'
            ? `Approve ${bulkConfirm.items.length} claims?`
            : `Mark ${bulkConfirm?.items.length ?? 0} claims as paid?`
        }
        description={
          bulkConfirm?.kind === 'approve'
            ? `${formatINR(bulkTotal)} in total. Employees will be notified.`
            : `${formatINR(bulkTotal)} in total. This records the payout and can't be undone.`
        }
        actionLabel={bulkConfirm?.kind === 'approve' ? 'Approve' : 'Mark paid'}
        actionVariant="primary"
        isActionLoading={isWorking}
        onAction={() => void handleConfirmBulk()}
      />
    </div>
  );
};

export default ReimbursementPage;
