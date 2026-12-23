import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button, DataTable, ErrorState } from '../../components/common';
import { Select, type SelectOption } from '../../components/common/Select/Select';
import { useMyTickets } from '../../features/feedback/hooks/useFeedback';
import { feedbackColumns } from '../../features/feedback/columns/feedbackColumns';
import { SubmitFeedbackModal } from '../../features/feedback/components/SubmitFeedbackModal/SubmitFeedbackModal';
import { FeedbackDetailDrawer } from '../../features/feedback/components/FeedbackDetailDrawer/FeedbackDetailDrawer';
import { FeedbackType, FeedbackStatus } from '../../features/feedback/types/feedbackTypes';

import styles from './FeedbackPage.module.scss';

import type { FeedbackTicket } from '../../features/feedback/types/feedbackTypes';

type TypeTab = 'ALL' | FeedbackType;

const TYPE_TABS: { key: TypeTab; label: string }[] = [
  { key: 'ALL', label: 'All requests' },
  { key: FeedbackType.ISSUE_REPORT, label: 'Problems' },
  { key: FeedbackType.FEEDBACK, label: 'Ideas' },
];

const FEEDBACK_STATUSES: SelectOption[] = [
  { value: FeedbackStatus.UNDER_REVIEW, label: 'Under review' },
  { value: FeedbackStatus.PLANNED, label: 'Planned' },
  { value: FeedbackStatus.DECLINED, label: 'Declined' },
  { value: FeedbackStatus.RELEASED, label: 'Released' },
];

const ISSUE_STATUSES: SelectOption[] = [
  { value: FeedbackStatus.ACKNOWLEDGED, label: 'Acknowledged' },
  { value: FeedbackStatus.IN_PROGRESS, label: 'In progress' },
  { value: FeedbackStatus.RESOLVED, label: 'Resolved' },
  { value: FeedbackStatus.CLOSED, label: 'Closed' },
];

const statusOptionsFor = (tab: TypeTab): SelectOption[] => [
  { value: '', label: 'Any status' },
  { value: FeedbackStatus.SUBMITTED, label: 'Submitted' },
  ...(tab === FeedbackType.FEEDBACK ? FEEDBACK_STATUSES : []),
  ...(tab === FeedbackType.ISSUE_REPORT ? ISSUE_STATUSES : []),
  ...(tab === 'ALL' ? [...ISSUE_STATUSES, ...FEEDBACK_STATUSES] : []),
];

const parseType = (value: string | null): TypeTab =>
  value === FeedbackType.FEEDBACK || value === FeedbackType.ISSUE_REPORT ? value : 'ALL';

/** Only accept in-app paths so the attached page can't be an arbitrary URL. */
const safeFromPath = (value: string | null): string | undefined => {
  if (value && value.startsWith('/') && !value.startsWith('//')) return value;
  if (typeof document !== 'undefined' && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === window.location.origin && ref.pathname !== '/support') {
        return `${ref.pathname}${ref.search}`;
      }
    } catch {
      // ignore malformed referrer
    }
  }
  return undefined;
};

/**
 * Help & support: one list of everything the person has sent us, one "New request" button.
 * Query params: `type` (FEEDBACK | ISSUE_REPORT) pre-filters the list and the form,
 * `new=1` opens the form straight away, `from=/path` is the page the problem happened on.
 */
const FeedbackPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const typeTab = parseType(searchParams.get('type'));
  const [sourcePath] = useState(() => safeFromPath(searchParams.get('from')));
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 20 });
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [submitOpen, setSubmitOpen] = useState(searchParams.get('new') === '1');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Drop the one-off `new`/`from` params so a refresh doesn't reopen the form.
  useEffect(() => {
    if (!searchParams.has('new') && !searchParams.has('from')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    next.delete('from');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const selectTab = (tab: TypeTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'ALL') next.delete('type');
    else next.set('type', tab);
    setSearchParams(next, { replace: true });
    setStatusFilter('');
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  };

  const queryParams = useMemo(
    () => ({
      page: pagination.pageIndex + 1,
      limit: pagination.pageSize,
      ...(typeTab !== 'ALL' ? { type: typeTab } : {}),
      ...(statusFilter ? { status: statusFilter as FeedbackStatus } : {}),
    }),
    [pagination, typeTab, statusFilter],
  );

  const { items, isLoading, error, refetch, pagination: meta } = useMyTickets(queryParams);

  const handleView = useCallback((ticket: FeedbackTicket) => {
    setSelectedTicketId(ticket.id);
  }, []);

  const columns = useMemo(() => feedbackColumns(), []);
  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const isFiltered = typeTab !== 'ALL' || !!statusFilter;

  const clearFilters = () => {
    selectTab('ALL');
  };

  const emptyMessage = isFiltered ? (
    <span>
      Nothing matches these filters.{' '}
      <button type="button" className={styles.linkButton} onClick={clearFilters}>
        Clear filters
      </button>
    </span>
  ) : (
    <span>
      You haven&apos;t sent anything yet. Spotted a problem or have an idea?{' '}
      <button type="button" className={styles.linkButton} onClick={() => setSubmitOpen(true)}>
        Tell us
      </button>
    </span>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Help & support"
        subtitle="Report a problem or share an idea. We'll reply here."
        actions={
          <Button variant="primary" onClick={() => setSubmitOpen(true)}>
            <Plus size={16} />
            New request
          </Button>
        }
      />

      <div className={styles.tabs} role="tablist" aria-label="Request type">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={typeTab === tab.key}
            className={`${styles.tab} ${typeTab === tab.key ? styles.activeTab : ''}`}
            onClick={() => selectTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.filterRow}>
        <div className={styles.filterSelect}>
          <Select
            options={statusOptionsFor(typeTab)}
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(String(v));
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
            placeholder="Any status"
          />
        </div>
      </div>

      {error ? (
        <ErrorState title="Couldn't load your requests" onRetry={() => refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          rowIdField="id"
          pagination={pagination}
          onPaginationChange={setPagination}
          pageCount={pageCount}
          manualPagination
          isLoading={isLoading}
          onRowClick={handleView}
          emptyMessage={emptyMessage}
        />
      )}

      <SubmitFeedbackModal
        isOpen={submitOpen}
        onClose={() => setSubmitOpen(false)}
        defaultType={typeTab === 'ALL' ? undefined : typeTab}
        sourcePath={sourcePath}
      />
      <FeedbackDetailDrawer ticketId={selectedTicketId} onClose={() => setSelectedTicketId(null)} />
    </div>
  );
};

export default FeedbackPage;
