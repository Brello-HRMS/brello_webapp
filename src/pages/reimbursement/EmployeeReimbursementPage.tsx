import React, { useState, useMemo, useCallback } from 'react';
import { Plus } from 'lucide-react';

import {
  PageHeader,
  DataTable,
  Button,
  NoDataFound,
  WarningModal,
  ErrorState,
} from '../../components/common';
import {
  useMyReimbursements,
  useDeleteReimbursement,
} from '../../features/reimbursement/hooks/useReimbursement';
import { employeeReimbursementColumns } from '../../features/reimbursement/columns/employeeReimbursementColumns';
import { AddReimbursementModal } from '../../features/reimbursement/components/AddReimbursementModal/AddReimbursementModal';
import { StatusFilterChips } from '../../features/reimbursement/components/StatusFilterChips/StatusFilterChips';
import {
  filterToQuery,
  type ReimbursementFilterKey,
} from '../../features/reimbursement/utils/statusFilters';
import noDepartmentImage from '../../assets/svg/department/no_department_found.svg';

import styles from './EmployeeReimbursementPage.module.scss';

import type { Reimbursement } from '../../features/reimbursement/types/reimbursementTypes';

const EmployeeReimbursementPage: React.FC = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [filter, setFilter] = useState<ReimbursementFilterKey>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReimbursement, setEditingReimbursement] = useState<Reimbursement | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedReimbursement, setSelectedReimbursement] = useState<Reimbursement | null>(null);

  const queryParams = useMemo(
    () => ({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      ...filterToQuery(filter),
    }),
    [pagination, filter],
  );

  const { items, isLoading, error, refetch, pagination: meta } = useMyReimbursements(queryParams);
  const { deleteReimbursement, isDeleting } = useDeleteReimbursement();

  const handleAdd = useCallback(() => {
    setEditingReimbursement(null);
    setIsModalOpen(true);
  }, []);

  const handleEdit = useCallback((r: Reimbursement) => {
    setEditingReimbursement(r);
    setIsModalOpen(true);
  }, []);

  const handleDelete = useCallback((r: Reimbursement) => {
    setSelectedReimbursement(r);
    setShowDeleteModal(true);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (selectedReimbursement) {
      try {
        await deleteReimbursement(selectedReimbursement.id);
        setShowDeleteModal(false);
        setSelectedReimbursement(null);
      } catch {
        // Hook renders error toast
      }
    }
  }, [deleteReimbursement, selectedReimbursement]);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingReimbursement(null);
  }, []);

  const columns = useMemo(
    () => employeeReimbursementColumns({ onEdit: handleEdit, onDelete: handleDelete }),
    [handleEdit, handleDelete],
  );

  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;

  const addButton = (
    <Button variant="primary" onClick={handleAdd}>
      <span className={styles.addBtn}>
        <Plus size={16} />
        Add reimbursement
      </span>
    </Button>
  );

  const handleFilterChange = (key: ReimbursementFilterKey) => {
    setFilter(key);
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const hasNoClaimsAtAll = !isLoading && !error && items.length === 0 && filter === 'all';

  const renderBody = () => {
    if (error) {
      return (
        <ErrorState
          title="Couldn't load your reimbursements"
          onRetry={() => {
            void refetch();
          }}
        />
      );
    }
    if (hasNoClaimsAtAll) {
      return (
        <NoDataFound
          title="No reimbursements yet"
          description="Submit a claim with your receipt and track it here until it's paid."
          buttonText="Add reimbursement"
          onButtonClick={handleAdd}
          noDataImage={noDepartmentImage}
          noDataImageAlt="No reimbursements"
        />
      );
    }
    return (
      <DataTable
        columns={columns}
        data={items}
        rowIdField="id"
        isLoading={isLoading}
        emptyMessage={
          <div className={styles.empty}>
            <p>No claims match this filter.</p>
            <Button variant="secondary" size="sm" onClick={() => handleFilterChange('all')}>
              Show all claims
            </Button>
          </div>
        }
        pagination={pagination}
        onPaginationChange={setPagination}
        pageCount={pageCount}
        manualPagination
      />
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Reimbursements"
        subtitle="Submit and track your expense claims"
        actions={hasNoClaimsAtAll ? undefined : addButton}
      />

      {!hasNoClaimsAtAll && (
        <StatusFilterChips value={filter} onChange={handleFilterChange} allFirst />
      )}

      {renderBody()}

      <AddReimbursementModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        editingReimbursement={editingReimbursement}
      />

      <WarningModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete this claim?"
        description={`"${selectedReimbursement?.title}" will be removed. This can’t be undone.`}
        actionLabel="Delete"
        isActionLoading={isDeleting}
        onAction={handleConfirmDelete}
      />
    </div>
  );
};

export default EmployeeReimbursementPage;
