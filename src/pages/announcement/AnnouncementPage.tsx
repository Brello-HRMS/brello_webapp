import React, { useState, useMemo, useCallback } from 'react';
import { Plus, Pencil, SendHorizonal, Archive, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import { ErrorState, ListControls } from '../../components/common';
import { Button } from '../../components/common/Button/Button';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import {
  useAnnouncements,
  usePublishAnnouncement,
  useArchiveAnnouncement,
  useDeleteAnnouncement,
} from '../../features/announcement/hooks/useAnnouncement';
import {
  adminAnnouncementColumns,
  STATUS_LABEL,
} from '../../features/announcement/columns/adminAnnouncementColumns';
import { CreateAnnouncementModal } from '../../features/announcement/components/CreateAnnouncementModal/CreateAnnouncementModal';
import { AnnouncementDetailDrawer } from '../../features/announcement/components/AnnouncementDetailDrawer/AnnouncementDetailDrawer';
import { announcementActionsFor } from '../../features/announcement/utils/announcementActions';
import { AnnouncementStatus } from '../../features/announcement/types/announcementTypes';

import styles from './AnnouncementPage.module.scss';

import type { Announcement } from '../../features/announcement/types/announcementTypes';

type StatusTab = 'ALL' | AnnouncementStatus;

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: AnnouncementStatus.PUBLISHED, label: 'Published' },
  { value: AnnouncementStatus.SCHEDULED, label: 'Scheduled' },
  { value: AnnouncementStatus.DRAFT, label: 'Drafts' },
  { value: AnnouncementStatus.ARCHIVED, label: 'Archived' },
];

const AnnouncementPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [previewState, setPreviewing] = useState<Announcement | null>(null);
  const [publishTarget, setPublishTarget] = useState<Announcement | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Announcement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);

  const debouncedSearch = useDebounce(searchQuery, 300);

  const queryParams = useMemo(
    () => ({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      search: debouncedSearch || undefined,
      status: statusTab === 'ALL' ? undefined : statusTab,
    }),
    [pagination, debouncedSearch, statusTab],
  );

  const { items, isLoading, error, refetch, pagination: meta } = useAnnouncements(queryParams);
  const { publishAnnouncement, isPublishing } = usePublishAnnouncement();
  const { archiveAnnouncement, isArchiving } = useArchiveAnnouncement();
  const { deleteAnnouncement, isDeleting } = useDeleteAnnouncement();

  // Deep link from the dashboard card: /announcements?id=<id>
  const linkedId = searchParams.get('id');
  const previewing =
    previewState ?? (linkedId ? (items.find((a) => a.id === linkedId) ?? null) : null);

  const closePreview = useCallback(() => {
    setPreviewing(null);
    if (searchParams.has('id')) {
      const next = new URLSearchParams(searchParams);
      next.delete('id');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleCreate = useCallback(() => {
    setEditingAnnouncement(null);
    setIsModalOpen(true);
  }, []);

  const handleEdit = useCallback((a: Announcement) => {
    setPreviewing(null);
    setEditingAnnouncement(a);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingAnnouncement(null);
  }, []);

  const runAndClose = useCallback(async (fn: () => Promise<unknown>, close: () => void) => {
    try {
      await fn();
      close();
      setPreviewing(null);
    } catch {
      // Mutation hook shows the error toast; keep the confirm open.
    }
  }, []);

  const { hasCreateAccess, hasEditAccess, hasDeleteAccess } = useModuleAccess(
    ModuleCode.ANNOUNCEMENT,
  );

  const columns = useMemo(
    () =>
      adminAnnouncementColumns({
        onEdit: hasEditAccess ? handleEdit : undefined,
        onPublishNow: hasEditAccess ? setPublishTarget : undefined,
        onArchive: hasEditAccess ? setArchiveTarget : undefined,
        onDelete: hasDeleteAccess ? setDeleteTarget : undefined,
      }),
    [handleEdit, hasEditAccess, hasDeleteAccess],
  );

  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const hasFilters = Boolean(debouncedSearch) || statusTab !== 'ALL';

  const previewActions = previewing
    ? (() => {
        const allowed = announcementActionsFor(previewing);
        const buttons = [
          hasDeleteAccess && allowed.canDelete && (
            <Button key="delete" variant="secondary" onClick={() => setDeleteTarget(previewing)}>
              <Trash2 size={16} /> Delete
            </Button>
          ),
          hasEditAccess && allowed.canArchive && (
            <Button key="archive" variant="secondary" onClick={() => setArchiveTarget(previewing)}>
              <Archive size={16} /> Archive
            </Button>
          ),
          hasEditAccess && allowed.canEdit && (
            <Button key="edit" variant="secondary" onClick={() => handleEdit(previewing)}>
              <Pencil size={16} /> Edit
            </Button>
          ),
          hasEditAccess && allowed.canPublishNow && (
            <Button key="publish" variant="primary" onClick={() => setPublishTarget(previewing)}>
              <SendHorizonal size={16} /> Publish now
            </Button>
          ),
        ].filter(Boolean);
        return buttons.length ? <div className={styles.previewActions}>{buttons}</div> : undefined;
      })()
    : undefined;

  return (
    <div>
      <PageHeader
        title="Announcements"
        subtitle="Share news with everyone, a department or specific people."
        actions={
          hasCreateAccess ? (
            <Button variant="primary" onClick={handleCreate}>
              <Plus size={16} />
              New announcement
            </Button>
          ) : undefined
        }
      />

      <div className={styles.tabs} role="tablist" aria-label="Filter by status">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={statusTab === tab.value}
            className={`${styles.tab} ${statusTab === tab.value ? styles.activeTab : ''}`}
            onClick={() => {
              setStatusTab(tab.value);
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ListControls
        searchPlaceholder="Search announcements..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showFilters={false}
        showSort={false}
        showViewSwitcher={false}
      />

      {error && items.length === 0 ? (
        <ErrorState title="Couldn't load announcements" onRetry={() => refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          isLoading={isLoading}
          rowIdField="id"
          onRowClick={setPreviewing}
          emptyMessage={
            hasFilters ? (
              <span>
                No announcements match these filters.{' '}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    setSearchQuery('');
                    setStatusTab('ALL');
                  }}
                >
                  Clear filters
                </button>
              </span>
            ) : (
              'No announcements yet. Use "New announcement" to share your first update.'
            )
          }
          pagination={pagination}
          onPaginationChange={setPagination}
          pageCount={pageCount}
          manualPagination
        />
      )}

      <AnnouncementDetailDrawer
        announcement={previewing}
        onClose={closePreview}
        markAsRead={false}
        meta={previewing ? `Status: ${STATUS_LABEL[previewing.status]}` : undefined}
        actions={previewActions}
      />

      <CreateAnnouncementModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        editingAnnouncement={editingAnnouncement}
      />

      <WarningModal
        isOpen={!!publishTarget}
        onClose={() => setPublishTarget(null)}
        title="Publish now?"
        description={`"${publishTarget?.title}" will be published now and sent to its audience${
          publishTarget?.send_email || publishTarget?.send_push
            ? ` by ${[publishTarget?.send_email && 'email', publishTarget?.send_push && 'push']
                .filter(Boolean)
                .join(' + ')}`
            : ''
        }.`}
        actionLabel={isPublishing ? 'Publishing...' : 'Publish now'}
        isActionLoading={isPublishing}
        onAction={() =>
          publishTarget &&
          runAndClose(
            () => publishAnnouncement(publishTarget.id),
            () => setPublishTarget(null),
          )
        }
      />

      <WarningModal
        isOpen={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        title="Archive announcement?"
        description={`"${archiveTarget?.title}" will be hidden from employees.`}
        actionLabel={isArchiving ? 'Archiving...' : 'Archive'}
        isActionLoading={isArchiving}
        onAction={() =>
          archiveTarget &&
          runAndClose(
            () => archiveAnnouncement(archiveTarget.id),
            () => setArchiveTarget(null),
          )
        }
      />

      <WarningModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete announcement?"
        description={`"${deleteTarget?.title}" will be deleted. This can't be undone.`}
        actionLabel={isDeleting ? 'Deleting...' : 'Delete'}
        isActionLoading={isDeleting}
        onAction={() =>
          deleteTarget &&
          runAndClose(
            () => deleteAnnouncement(deleteTarget.id),
            () => setDeleteTarget(null),
          )
        }
      />
    </div>
  );
};

export default AnnouncementPage;
