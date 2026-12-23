import { useCallback, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import no_client from '../../assets/svg/department/no_department_found.svg';
import {
  Button,
  DataTable,
  ErrorState,
  ExcelExport,
  ListControls,
  NoDataFound,
  PageHeader,
  PermissionGate,
  WarningModal,
} from '../../components/common';
import { clientColumns } from '../../features/client/columns/clientColumns';
import { useDeleteClient } from '../../features/client/hooks/useDeleteClient';
import { useClients } from '../../features/client/hooks/useClients';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode, ActionCode } from '../../enum/modules';
import { SortOrder, Status } from '../../types/common';
import { AddClientModal } from '../../features/client/components/AddClientModal/AddClientModal';

import styles from './ClientPage.module.scss';

import type { SortOption, ViewType } from '../../components/common';
import type { Client } from '../../features/client/types/clientType';

const SORT_OPTIONS: SortOption[] = [
  { label: 'Alphabetical (A-Z)', value: `name:${SortOrder.ASC}` },
  { label: 'Alphabetical (Z-A)', value: `name:${SortOrder.DESC}` },
  { label: 'Newest first', value: `created_at:${SortOrder.DESC}` },
  { label: 'Oldest first', value: `created_at:${SortOrder.ASC}` },
];

const STATUS_OPTIONS = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Active', value: Status.ACTIVE },
  { label: 'Inactive', value: Status.INACTIVE },
];

const ClientPage = () => {
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewType, setViewType] = useState<ViewType>('table');
  const [selectedSort, setSelectedSort] = useState(`name:${SortOrder.ASC}`);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  // Modal states
  const [showDeleteClientModal, setShowDeleteClientModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);

  // Multi-select state
  const [isMultiSelectActive, setIsMultiSelectActive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const { mutate: deleteClient, isPending: isDeletingClient } = useDeleteClient();
  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasExportAccess } = useModuleAccess(
    ModuleCode.PROJECT_CLIENTS,
  );

  const navigate = useNavigate();

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const queryParams = useMemo(() => {
    const [sortBy, sortOrder] = selectedSort.split(':');
    return {
      status: selectedStatus === 'ALL' ? undefined : (selectedStatus as Status),
      sort_by: sortBy,
      sort_order: sortOrder as SortOrder,
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearchQuery || undefined,
    };
  }, [selectedSort, selectedStatus, pagination, debouncedSearchQuery]);

  const { data: response, isLoading, isError, refetch } = useClients(queryParams);

  const clientList = useMemo(() => response?.data?.data || [], [response]);

  const handleAddClient = useCallback(() => {
    setEditingClient(null);
    setIsAddClientOpen(true);
  }, []);

  const handleEditClient = useCallback((client: Client) => {
    setEditingClient(client);
    setIsAddClientOpen(true);
  }, []);

  const handleDeleteClick = useCallback((client: Client) => {
    setSelectedClient(client);
    setShowDeleteClientModal(true);
  }, []);

  const handleDeleteClient = useCallback(() => {
    if (selectedClient) {
      deleteClient(selectedClient.id, {
        onSuccess: () => {
          setShowDeleteClientModal(false);
          setSelectedClient(null);
        },
      });
    }
  }, [selectedClient, deleteClient]);

  const excelExportData = useMemo(() => {
    const dataToExport = isMultiSelectActive
      ? clientList.filter((client) => selectedIds[client.id])
      : clientList;

    return dataToExport.map((client) => ({
      Name: client.name,
      POC: client.poc_name,
      Email: client.poc_email,
      Phone: client.poc_phone,
      Address: client.address,
      Status: client.status,
    }));
  }, [clientList, isMultiSelectActive, selectedIds]);

  const handleView = useCallback(
    (client: Client) => {
      navigate(`/project/clients/${client.id}`);
    },
    [navigate],
  );

  if (isError && !response) {
    return <ErrorState title="Couldn't load clients" onRetry={() => refetch()} />;
  }

  // Main empty state
  if (!isLoading && clientList.length === 0 && !debouncedSearchQuery && selectedStatus === 'ALL') {
    return (
      <>
        <NoDataFound
          title="No clients yet"
          description="Add a client to start creating projects and tracking billable time."
          noDataImage={no_client}
          noDataImageAlt="No client found"
          buttonText={hasCreateAccess ? 'Add new client' : undefined}
          onButtonClick={hasCreateAccess ? handleAddClient : undefined}
          showButtonIcon={hasCreateAccess}
        />
        <AddClientModal
          open={isAddClientOpen}
          onClose={() => {
            setIsAddClientOpen(false);
            setEditingClient(null);
          }}
          client={editingClient}
        />
      </>
    );
  }

  return (
    <div className={` ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title="Clients"
        subtitle="The companies you do billable work for."
        actions={
          <>
            {hasExportAccess && (
              <ExcelExport
                data={excelExportData}
                filename="clients.xlsx"
                sheetName="Clients"
                buttonText={
                  isMultiSelectActive
                    ? `Export selected (${Object.values(selectedIds).filter(Boolean).length})`
                    : 'Export all'
                }
                variant="secondary"
                disabled={
                  isMultiSelectActive && Object.values(selectedIds).filter(Boolean).length === 0
                }
              />
            )}
            <PermissionGate module={ModuleCode.PROJECT_CLIENTS} action={ActionCode.CREATE}>
              <Button
                variant="primary"
                onClick={handleAddClient}
                disabled={isMultiSelectActive}
                title={isMultiSelectActive ? 'Disable multi-select to add client' : undefined}
              >
                <Plus size={16} />
                Add client
              </Button>
            </PermissionGate>
          </>
        }
      />

      <ListControls
        searchPlaceholder="Search clients..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewType={viewType}
        showViewSwitcher={false}
        onViewTypeChange={setViewType}
        sortOptions={SORT_OPTIONS}
        selectedSort={selectedSort}
        onSortChange={setSelectedSort}
        filterOptions={STATUS_OPTIONS}
        selectedFilter={selectedStatus}
        onFilterChange={setSelectedStatus}
        filterTitle="Filters"
        showMultiSelect={true}
        isMultiSelectActive={isMultiSelectActive}
        onMultiSelectToggle={() => {
          setIsMultiSelectActive(!isMultiSelectActive);
          if (isMultiSelectActive) {
            setSelectedIds({});
          }
        }}
      />

      <DataTable
        columns={clientColumns({
          isMultiSelectActive,
          onEdit: hasEditAccess ? handleEditClient : undefined,
          onDelete: hasDeleteAccess ? handleDeleteClick : undefined,
        })}
        data={clientList}
        isLoading={isLoading}
        onRowClick={isMultiSelectActive ? undefined : handleView}
        emptyMessage="No clients match these filters."
        pagination={pagination}
        onPaginationChange={setPagination}
        manualPagination={true}
        pageCount={response?.data?.meta?.totalPages || 0}
        enableRowSelection={isMultiSelectActive}
        rowSelection={selectedIds}
        onRowSelectionChange={setSelectedIds}
        rowIdField="id"
      />

      <WarningModal
        isOpen={showDeleteClientModal}
        onClose={() => setShowDeleteClientModal(false)}
        title="Delete client?"
        description={`Delete ${selectedClient?.name}? This can't be undone.`}
        actionLabel="Delete"
        isActionLoading={isDeletingClient}
        onAction={handleDeleteClient}
      />

      <AddClientModal
        key={isAddClientOpen ? (editingClient?.id ?? 'new') : 'closed'}
        open={isAddClientOpen}
        onClose={() => {
          setIsAddClientOpen(false);
          setEditingClient(null);
        }}
        client={editingClient}
      />
    </div>
  );
};

export default ClientPage;
