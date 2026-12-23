import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Mail, MapPin, Pencil, Phone, Plus } from 'lucide-react';

import no_client from '../../assets/svg/department/no_department_found.svg';
import {
  Button,
  DataTable,
  NoDataFound,
  ListControls,
  PermissionGate,
  WarningModal,
} from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { useClient } from '../../features/client/hooks/useClient';
import { useProjects } from '../../features/project/hooks/useProjects';
import { projectColumns } from '../../features/project/columns/projectColumns';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode, ActionCode } from '../../enum/modules';
import { AddProjectModal } from '../../features/project/components/AddProjectModal';
import { useDeleteProject } from '../../features/project/hooks/useDeleteProject';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';
import { AddClientModal } from '../../features/client/components/AddClientModal/AddClientModal';
import { EntityActivity } from '../../features/audit/components/EntityActivity';
import { Status } from '../../types/common';

import styles from './ClientDetailPage.module.scss';

import type { Project, ProjectStatus } from '../../features/project/types/projectType';

const STATUS_OPTIONS = [
  { label: 'All statuses', value: 'ALL' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'On hold', value: 'ON_HOLD' },
  { label: 'Completed', value: 'COMPLETED' },
];

const STAT_STATUSES: { label: string; status: ProjectStatus }[] = [
  { label: 'Active', status: 'ACTIVE' as ProjectStatus },
  { label: 'Completed', status: 'COMPLETED' as ProjectStatus },
  { label: 'On hold', status: 'ON_HOLD' as ProjectStatus },
];

/** Count of this client's projects in one status, straight from the API. */
const useProjectCount = (clientId: string, status?: ProjectStatus) => {
  const { data } = useProjects(clientId, { status, page: 1, limit: 1 });
  return data?.data?.meta?.total;
};

const ClientDetailPage = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | undefined>(undefined);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isEditClientOpen, setIsEditClientOpen] = useState(false);

  const { mutate: deleteProject, isPending: isDeleting } = useDeleteProject();
  const { hasEditAccess, hasDeleteAccess } = useModuleAccess(ModuleCode.PROJECT_PROJECTS);
  const { hasEditAccess: canEditClient } = useModuleAccess(ModuleCode.PROJECT_CLIENTS);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const queryParams = useMemo(() => {
    return {
      status: selectedStatus === 'ALL' ? undefined : (selectedStatus as ProjectStatus),
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearchQuery || undefined,
    };
  }, [selectedStatus, pagination, debouncedSearchQuery]);

  const { data: client, isLoading: isClientLoading } = useClient(id || '');
  useBreadcrumbLabel(id, client?.name);
  const { data: projectsResponse } = useProjects(id || '', queryParams);

  const projects = useMemo(() => projectsResponse?.data?.data || [], [projectsResponse]);
  const projectCount = projectsResponse?.data?.meta?.total || 0;

  // Stats come from the API (all pages), not from the 10 rows on screen.
  const totalCount = useProjectCount(id || '');
  const activeCount = useProjectCount(id || '', STAT_STATUSES[0].status);
  const completedCount = useProjectCount(id || '', STAT_STATUSES[1].status);
  const onHoldCount = useProjectCount(id || '', STAT_STATUSES[2].status);
  const statValues = [activeCount, completedCount, onHoldCount];
  const formatStat = (n?: number) => (n == null ? '—' : String(n));

  const handleViewProject = useCallback(
    (project: Project) => {
      navigate(`/project/clients/${id}/projects/${project.id}`);
    },
    [navigate, id],
  );

  const handleEditProject = useCallback((project: Project) => {
    setEditingProject(project);
    setIsAddModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsAddModalOpen(false);
    setEditingProject(undefined);
  }, []);

  const handleDeleteClick = useCallback((project: Project) => {
    setSelectedProject(project);
    setShowDeleteModal(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (selectedProject) {
      deleteProject(selectedProject.id, {
        onSuccess: () => {
          setShowDeleteModal(false);
          setSelectedProject(null);
        },
      });
    }
  }, [selectedProject, deleteProject]);

  const columns = useMemo(
    () =>
      projectColumns({
        onEdit: hasEditAccess ? handleEditProject : undefined,
        onDelete: hasDeleteAccess ? handleDeleteClick : undefined,
      }),
    [handleEditProject, handleDeleteClick, hasEditAccess, hasDeleteAccess],
  );

  if (isClientLoading) {
    return (
      <div className={styles.loadingState}>
        <Loader size="md" />
      </div>
    );
  }

  if (!client) {
    return (
      <NoDataFound
        title="Client not found"
        description="The client you are looking for does not exist or has been removed."
        noDataImage={no_client}
        noDataImageAlt="Client not found"
      />
    );
  }

  return (
    <div className={styles.container}>
      {/* Client Info Card */}
      <div className={styles.clientInfoCard}>
        <div className={styles.pocSidebar}>
          <span className={styles.pocLabel}>Point of contact</span>
          <div className={styles.pocImageContainer}>
            {resolveAssetUrl(client.logo_url || client.logo) ? (
              <img
                src={resolveAssetUrl(client.logo_url || client.logo) ?? undefined}
                alt={client.poc_name}
                className={styles.pocImage}
              />
            ) : (
              <div className={styles.pocPlaceholder}>{client.poc_name?.charAt(0) || 'P'}</div>
            )}
          </div>
          <h4 className={styles.pocName}>{client.poc_name || 'Not added'}</h4>
          <div className={styles.pocContact}>
            {client.poc_phone && (
              <a className={styles.contactItem} title="Phone" href={`tel:${client.poc_phone}`}>
                <Phone size={16} className={styles.contactIcon} />
                <span>{client.poc_phone}</span>
              </a>
            )}
            {client.poc_email && (
              <a className={styles.contactItem} title="Email" href={`mailto:${client.poc_email}`}>
                <Mail size={16} className={styles.contactIcon} />
                <span>{client.poc_email}</span>
              </a>
            )}
          </div>
        </div>

        <div className={styles.mainContent}>
          <div className={styles.clientHeader}>
            <div className={styles.headerLeft}>
              <div className={styles.clientLogo}>
                {resolveAssetUrl(client.logo_url || client.logo) ? (
                  <img
                    src={resolveAssetUrl(client.logo_url || client.logo) ?? undefined}
                    alt={client.name}
                  />
                ) : (
                  <div className={styles.placeholderLogo}>{client.name.charAt(0)}</div>
                )}
              </div>
              <div className={styles.titleInfo}>
                <div className={styles.nameRow}>
                  <h2>{client.name}</h2>
                  <span
                    className={`${styles.statusBadge} ${
                      client.status === Status.ACTIVE ? styles.active : styles.inactive
                    }`}
                  >
                    {client.status === Status.ACTIVE ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className={styles.addedOn}>
                  Added on{' '}
                  {new Date(client.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
            </div>
            {canEditClient && (
              <Button variant="secondary" onClick={() => setIsEditClientOpen(true)}>
                <Pencil size={16} /> Edit client
              </Button>
            )}
          </div>

          {client.address && (
            <div className={styles.addressSection}>
              <MapPin size={20} className={styles.addressIcon} />
              <div className={styles.addressInfo}>
                <span className={styles.addressLabel}>Registered address</span>
                <p className={styles.addressValue}>{client.address}</p>
              </div>
            </div>
          )}

          <div className={styles.statisticsSection}>
            <span className={styles.statsTitle}>Projects</span>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Total</span>
                <span className={styles.statValue}>{formatStat(totalCount)}</span>
              </div>
              {STAT_STATUSES.map(({ label }, i) => (
                <div key={label} className={styles.statCard}>
                  <span className={styles.statLabel}>{label}</span>
                  <span className={styles.statValue}>{formatStat(statValues[i])}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Projects Section */}
      <div className={styles.projectsSection}>
        <div className={styles.sectionHeader}>
          <div className={styles.titleInfo}>
            <h3>Projects</h3>
            <span className={styles.countBadge}>{projectCount} total</span>
          </div>
          <PermissionGate module={ModuleCode.PROJECT_PROJECTS} action={ActionCode.CREATE}>
            <Button
              variant="primary"
              onClick={() => {
                setEditingProject(undefined);
                setIsAddModalOpen(true);
              }}
              disabled={isDeleting}
            >
              <Plus size={16} />
              New project
            </Button>
          </PermissionGate>
        </div>
        <p className={styles.sectionSubtitle}>Click a project to open it</p>

        <ListControls
          searchPlaceholder="Search projects..."
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showViewSwitcher={false}
          showSort={false}
          filterOptions={STATUS_OPTIONS}
          selectedFilter={selectedStatus}
          onFilterChange={setSelectedStatus}
          filterTitle="Status"
          className={styles.listControls}
        />

        <DataTable
          columns={columns}
          data={projects}
          onRowClick={handleViewProject}
          emptyMessage={
            debouncedSearchQuery || selectedStatus !== 'ALL'
              ? 'No projects match these filters.'
              : 'No projects for this client yet.'
          }
          pagination={pagination}
          onPaginationChange={setPagination}
          manualPagination={true}
          pageCount={projectsResponse?.data?.meta?.totalPages || 0}
          enableRowSelection={false}
          rowIdField="id"
        />
      </div>

      <div className={styles.activity}>
        <EntityActivity entityType="client" entityId={client.id} />
      </div>

      <WarningModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete project?"
        description={`Delete "${selectedProject?.name}"? This can't be undone.`}
        actionLabel="Delete"
        isActionLoading={isDeleting}
        onAction={handleConfirmDelete}
      />

      <AddProjectModal
        key={isAddModalOpen ? (editingProject?.id ?? 'new') : 'closed'}
        isOpen={isAddModalOpen}
        onClose={handleCloseModal}
        clientId={id || ''}
        project={editingProject}
      />

      {canEditClient && (
        <AddClientModal
          key={isEditClientOpen ? client.id : 'closed'}
          open={isEditClientOpen}
          onClose={() => setIsEditClientOpen(false)}
          client={client}
        />
      )}
    </div>
  );
};

export default ClientDetailPage;
