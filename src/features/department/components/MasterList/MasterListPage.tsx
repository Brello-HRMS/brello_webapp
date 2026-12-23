import { useCallback, useMemo, useState } from 'react';
import { Edit2, Power, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import {
  AlertModal,
  Button,
  Checkbox,
  DataTable,
  ErrorState,
  ExcelExport,
  ListControls,
  NoDataFound,
  PageHeader,
  StatusBadge,
  WarningModal,
} from '../../../../components/common';
import { useDebounce } from '../../../../hooks/useDebounce';
import { useModuleAccess } from '../../../../hooks/useModuleAccess';
import { SortOrder, Status } from '../../../../types/common';
import { getEmployees } from '../../../employee/api/employee';
import { showToast } from '../../../ToastFeature/ShowToast';

import { MasterCard } from './MasterCard';
import { RowActionsMenu, type RowAction } from './RowActionsMenu';
import styles from './MasterList.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { SortOption, ViewType } from '../../../../components/common';
import type { MasterConfig, MasterListQuery, MasterRecord } from './masterListTypes';

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How many employees are assigned to the record (one tiny employees request). */
const countMembers = async (filter: 'departmentId' | 'designationId', id: string) => {
  const res = await getEmployees({ [filter]: id, page: 1, limit: 1 });
  return res?.data?.meta?.total ?? res?.data?.data?.length ?? 0;
};

type PendingAction<T> =
  | { kind: 'toggle'; item: T }
  | { kind: 'delete'; item: T }
  | { kind: 'blocked'; item: T; members: number; action: 'deactivate' | 'delete' };

interface MasterListPageProps<T extends MasterRecord> {
  config: MasterConfig<T>;
}

/** The shared list page behind Organisation → Departments and → Designations. */
export const MasterListPage = <T extends MasterRecord>({ config }: MasterListPageProps<T>) => {
  const { noun, plural } = config;
  const navigate = useNavigate();

  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 12 });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewType, setViewType] = useState<ViewType>('grid');
  const [selectedSort, setSelectedSort] = useState(`${config.nameField}:${SortOrder.ASC}`);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [formItem, setFormItem] = useState<T | null | undefined>(undefined);
  const [pending, setPending] = useState<PendingAction<T> | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasExportAccess } = useModuleAccess(
    config.moduleCode,
  );
  const update = config.useUpdate();
  const remove = config.useDelete();

  const debouncedSearch = useDebounce(searchQuery, 300);
  const query: MasterListQuery = useMemo(() => {
    const [sortBy, sortOrder] = selectedSort.split(':');
    return {
      search: debouncedSearch.trim(),
      status: selectedStatus === 'ALL' ? undefined : (selectedStatus as Status),
      sortBy,
      sortOrder: sortOrder as SortOrder,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize,
    };
  }, [selectedSort, selectedStatus, pagination, debouncedSearch]);

  const { items, total, pageCount, isLoading, isError, refetch } = config.useList(query);
  const hasFilters = !!debouncedSearch.trim() || selectedStatus !== 'ALL';

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds],
  );
  const toggleSelected = useCallback(
    (id: string) => setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] })),
    [],
  );

  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    resetPage();
  };

  const openItem = useCallback(
    (item: T) => {
      if (item.status === Status.INACTIVE) return;
      navigate(`${config.basePath}/${item.id}`);
    },
    [navigate, config.basePath],
  );

  // Deactivating or deleting a record that still has employees would orphan them
  const guardMembers = useCallback(
    async (item: T, action: 'deactivate' | 'delete', next: PendingAction<T>) => {
      setIsChecking(true);
      try {
        const members = await countMembers(config.memberFilter, item.id);
        setPending(members > 0 ? { kind: 'blocked', item, members, action } : next);
      } catch {
        showToast(`Couldn't check the ${noun}'s employees. Try again.`, 'error');
      } finally {
        setIsChecking(false);
      }
    },
    [config.memberFilter, noun],
  );

  const getActions = useCallback(
    (item: T): RowAction[] => {
      const isActive = item.status !== Status.INACTIVE;
      const actions: RowAction[] = [];
      if (hasEditAccess && isActive) {
        actions.push({
          label: 'Edit',
          icon: <Edit2 size={16} />,
          onClick: () => setFormItem(item),
        });
      }
      if (hasEditAccess) {
        actions.push({
          label: isActive ? 'Deactivate' : 'Activate',
          icon: <Power size={16} />,
          onClick: () =>
            isActive
              ? void guardMembers(item, 'deactivate', { kind: 'toggle', item })
              : setPending({ kind: 'toggle', item }),
        });
      }
      if (hasDeleteAccess) {
        actions.push({
          label: 'Delete',
          icon: <Trash2 size={16} />,
          danger: true,
          onClick: () => void guardMembers(item, 'delete', { kind: 'delete', item }),
        });
      }
      return actions;
    },
    [hasEditAccess, hasDeleteAccess, guardMembers],
  );

  const columns = useMemo<ColumnDef<T>[]>(() => {
    const pageIds = items.map((i) => i.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds[id]);
    const someSelected = pageIds.some((id) => selectedIds[id]);
    return [
      {
        id: 'select',
        size: 48,
        header: () => (
          <Checkbox
            checked={allSelected}
            indeterminate={someSelected && !allSelected}
            aria-label={`Select all ${plural} on this page`}
            onChange={() =>
              setSelectedIds((prev) => {
                const next = { ...prev };
                pageIds.forEach((id) => {
                  next[id] = !allSelected;
                });
                return next;
              })
            }
          />
        ),
        cell: ({ row }) => (
          // Selecting must not open the record
          <span onClick={(e) => e.stopPropagation()}>
            <Checkbox
              checked={!!selectedIds[row.original.id]}
              onChange={() => toggleSelected(row.original.id)}
              aria-label={`Select ${config.getName(row.original)}`}
            />
          </span>
        ),
      },
      {
        id: 'name',
        header: capitalise(noun),
        size: 260,
        cell: ({ row }) => (
          <div className={styles.nameCell}>
            <span className={styles.nameIcon}>{config.renderIcon(row.original)}</span>
            <span className={styles.nameText}>{config.getName(row.original)}</span>
          </div>
        ),
      },
      {
        id: 'code',
        header: 'Code',
        size: 140,
        cell: ({ row }) => <span className={styles.code}>{row.original.code}</span>,
      },
      ...(config.extraColumns ?? []).map<ColumnDef<T>>((c) => ({
        id: c.id,
        header: c.header,
        size: 180,
        cell: ({ row }) => c.cell(row.original),
      })),
      {
        id: 'status',
        header: 'Status',
        size: 130,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: '',
        size: 56,
        cell: ({ row }) => (
          <RowActionsMenu
            actions={getActions(row.original)}
            label={`Actions for ${config.getName(row.original)}`}
          />
        ),
      },
    ];
  }, [items, selectedIds, plural, noun, config, getActions, toggleSelected]);

  const handleExport = useCallback(async () => {
    try {
      const all = await config.fetchAll(query);
      const rows = selectedList.length > 0 ? all.filter((i) => selectedIds[i.id]) : all;
      return rows.map(config.toExportRow);
    } catch {
      showToast(`Couldn't export ${plural}. Try again.`, 'error');
      return [];
    }
  }, [config, query, selectedList, selectedIds, plural]);

  const confirmPending = () => {
    if (!pending || pending.kind === 'blocked') return;
    const { item } = pending;
    if (pending.kind === 'delete') {
      remove.mutate(item.id, {
        onSuccess: () => {
          setPending(null);
          setSelectedIds((prev) => ({ ...prev, [item.id]: false }));
        },
      });
      return;
    }
    const nextStatus = item.status === Status.ACTIVE ? Status.INACTIVE : Status.ACTIVE;
    update.mutate(
      { id: item.id, params: { status: nextStatus } },
      { onSuccess: () => setPending(null) },
    );
  };

  const openAdd = () => setFormItem(null);
  const formModal = (
    <config.FormModal
      key={formItem === undefined ? 'closed' : (formItem?.id ?? 'new')}
      open={formItem !== undefined}
      onClose={() => setFormItem(undefined)}
      item={formItem ?? null}
    />
  );

  // First run: nothing exists yet
  if (!isLoading && !isError && total === 0 && items.length === 0 && !hasFilters) {
    return (
      <>
        <NoDataFound
          title={`No ${plural} yet`}
          description={`Add your first ${noun} to organise your team.`}
          noDataImage={config.emptyImage}
          noDataImageAlt=""
          buttonText={hasCreateAccess ? `Add ${noun}` : undefined}
          onButtonClick={hasCreateAccess ? openAdd : undefined}
          showButtonIcon={hasCreateAccess}
        />
        {formModal}
      </>
    );
  }

  const noMatches = (
    <div className={styles.noMatches}>
      <p>No {plural} match your filters.</p>
      <Button variant="secondary" onClick={clearFilters}>
        Clear filters
      </Button>
    </div>
  );

  const renderContent = () => {
    if (isError) {
      return <ErrorState title={`Couldn't load ${plural}`} onRetry={() => refetch()} />;
    }

    if (viewType === 'table') {
      return (
        <DataTable
          columns={columns}
          data={items}
          isLoading={isLoading}
          pagination={pagination}
          onPaginationChange={setPagination}
          manualPagination
          pageCount={pageCount}
          rowIdField="id"
          onRowClick={openItem}
          emptyMessage={hasFilters ? noMatches : undefined}
        />
      );
    }

    if (isLoading && items.length === 0) {
      return (
        <div className={styles.grid}>
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={`skeleton-${index}`} className={styles.cardSkeleton} />
          ))}
        </div>
      );
    }
    if (items.length === 0) return noMatches;

    return (
      <>
        <div className={styles.grid}>
          {items.map((item) => (
            <MasterCard
              key={item.id}
              name={config.getName(item)}
              code={item.code}
              status={item.status}
              icon={config.renderIcon(item)}
              memberAvatars={config.getMemberAvatars?.(item)}
              actions={getActions(item)}
              onOpen={item.status === Status.INACTIVE ? undefined : () => openItem(item)}
              isSelected={!!selectedIds[item.id]}
              onToggleSelect={() => toggleSelected(item.id)}
            />
          ))}
        </div>
        {pageCount > 1 && (
          <div className={styles.pager}>
            <Button
              variant="secondary"
              disabled={pagination.pageIndex === 0}
              onClick={() => setPagination((p) => ({ ...p, pageIndex: p.pageIndex - 1 }))}
            >
              Previous
            </Button>
            <span>
              Page {pagination.pageIndex + 1} of {pageCount}
            </span>
            <Button
              variant="secondary"
              disabled={pagination.pageIndex >= pageCount - 1}
              onClick={() => setPagination((p) => ({ ...p, pageIndex: p.pageIndex + 1 }))}
            >
              Next
            </Button>
          </div>
        )}
      </>
    );
  };

  const pendingName = pending ? config.getName(pending.item) : '';
  const isActivating = pending?.kind === 'toggle' && pending.item.status === Status.INACTIVE;

  return (
    <div className={styles.container}>
      <PageHeader
        title={capitalise(plural)}
        subtitle={`Define and manage your company's ${plural}.`}
        actions={
          <>
            {hasExportAccess && (
              <ExcelExport
                onExportData={handleExport}
                filename={`${plural}.xlsx`}
                sheetName={capitalise(plural)}
                buttonText={
                  selectedList.length > 0
                    ? `Export selected (${selectedList.length})`
                    : 'Export all'
                }
                variant="secondary"
              />
            )}
            {hasCreateAccess && (
              <Button variant="primary" onClick={openAdd}>
                <Plus size={16} />
                Add {noun}
              </Button>
            )}
          </>
        }
      />

      <ListControls
        searchPlaceholder={`Search ${plural}…`}
        searchQuery={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          resetPage();
        }}
        viewType={viewType}
        onViewTypeChange={setViewType}
        sortOptions={
          [
            { label: 'Name (A–Z)', value: `${config.nameField}:${SortOrder.ASC}` },
            { label: 'Name (Z–A)', value: `${config.nameField}:${SortOrder.DESC}` },
            { label: 'Newest first', value: `created_at:${SortOrder.DESC}` },
            { label: 'Oldest first', value: `created_at:${SortOrder.ASC}` },
          ] satisfies SortOption[]
        }
        selectedSort={selectedSort}
        onSortChange={(v) => {
          setSelectedSort(v);
          resetPage();
        }}
        filterOptions={[
          { label: 'All statuses', value: 'ALL' },
          { label: 'Active', value: Status.ACTIVE },
          { label: 'Inactive', value: Status.INACTIVE },
        ]}
        selectedFilter={selectedStatus}
        onFilterChange={(v) => {
          setSelectedStatus(v);
          resetPage();
        }}
        filterTitle="Status"
      />

      {selectedList.length > 0 && (
        <div className={styles.selectionBar} role="status">
          <span>{selectedList.length} selected</span>
          <button type="button" className={styles.linkButton} onClick={() => setSelectedIds({})}>
            Clear selection
          </button>
        </div>
      )}

      {renderContent()}

      <WarningModal
        isOpen={pending?.kind === 'toggle' || pending?.kind === 'delete'}
        onClose={() => setPending(null)}
        title={
          pending?.kind === 'delete'
            ? `Delete ${pendingName}?`
            : `${isActivating ? 'Activate' : 'Deactivate'} ${pendingName}?`
        }
        description={
          pending?.kind === 'delete'
            ? `${pendingName} will be removed permanently. This can't be undone.`
            : isActivating
              ? `${pendingName} will be available for employee assignments again.`
              : `${pendingName} will no longer be available for new employee assignments. You can activate it again later.`
        }
        actionLabel={
          pending?.kind === 'delete' ? 'Delete' : isActivating ? 'Activate' : 'Deactivate'
        }
        actionVariant={isActivating ? 'primary' : 'danger'}
        onAction={confirmPending}
        isActionLoading={update.isPending || remove.isPending}
      />

      <AlertModal
        isOpen={pending?.kind === 'blocked'}
        onClose={() => setPending(null)}
        title={
          pending?.kind === 'blocked'
            ? `Can't ${pending.action} ${pendingName}`
            : `Can't change ${noun}`
        }
        alertMessage={
          pending?.kind === 'blocked'
            ? `${pending.members} ${pending.members === 1 ? 'employee is' : 'employees are'} still assigned.`
            : ''
        }
        description={`Move these employees to another ${noun} first, so their records and payroll stay correct.`}
        actionLabel="View employees"
        onAction={() => {
          const id = pending?.item.id;
          setPending(null);
          if (id) navigate(`${config.basePath}/${id}`);
        }}
      />

      {isChecking && (
        <span className={styles.srOnly} role="status">
          Checking employees…
        </span>
      )}

      {formModal}
    </div>
  );
};
