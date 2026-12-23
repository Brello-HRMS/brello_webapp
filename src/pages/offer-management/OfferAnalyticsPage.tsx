import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { DataTable, ErrorState, NoDataFound, PageHeader, Select } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { OfferStatusBadge } from '../../features/offer-management/components/OfferStatusBadge/OfferStatusBadge';
import { useOfferAnalytics, useOffers } from '../../features/offer-management/hooks/useOffers';

import styles from './OfferAnalyticsPage.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type {
  Offer,
  OfferFunnel,
  OfferFunnelStage,
} from '../../features/offer-management/types/offerTypes';

/**
 * Offer analytics. Counts come from GET /offer-management/analytics?from=…,
 * which counts every offer SENT in the period on the server; clicking a stage
 * lists those offers via GET /offers?stage=…&sent_from=….
 */

const STAGE_LIST_LIMIT = 50;

type RangeKey = '30' | '90' | '365' | 'all';
const RANGE_OPTIONS: { label: string; value: RangeKey }[] = [
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last 12 months', value: '365' },
  { label: 'All time', value: 'all' },
];

type StageKey = OfferFunnelStage;

const STAGE_LABELS: Record<StageKey, string> = {
  sent: 'Sent',
  viewed: 'Viewed',
  accepted: 'Accepted',
  joined: 'Joined',
  awaiting: 'Awaiting response',
};

const FUNNEL: StageKey[] = ['sent', 'viewed', 'accepted', 'joined'];

const EMPTY_FUNNEL: OfferFunnel = { sent: 0, viewed: 0, accepted: 0, joined: 0, awaiting: 0 };

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Local calendar date N days ago as YYYY-MM-DD. */
const daysAgo = (days: number, now: number) => {
  const d = new Date(now - days * 24 * 60 * 60 * 1000);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const columns: ColumnDef<Offer>[] = [
  {
    id: 'candidate',
    header: 'Candidate',
    cell: ({ row }) =>
      row.original.candidate
        ? `${row.original.candidate.first_name} ${row.original.candidate.last_name}`
        : '—',
  },
  { id: 'position', header: 'Position', cell: ({ row }) => row.original.position ?? '—' },
  {
    id: 'status',
    header: 'Status',
    cell: ({ row }) => <OfferStatusBadge status={row.original.offer_status} />,
  },
  {
    id: 'sent',
    header: 'Sent',
    cell: ({ row }) =>
      row.original.sent_at ? new Date(row.original.sent_at).toLocaleDateString() : '—',
  },
];

const OfferAnalyticsPage = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKey>('90');
  const [selectedStage, setSelectedStage] = useState<StageKey | null>(null);

  // Fixed for the life of the page so the period doesn't drift between renders.
  const [now] = useState(() => Date.now());
  const from = range === 'all' ? undefined : daysAgo(Number(range), now);

  const {
    data: analyticsRes,
    isLoading,
    isError,
    refetch,
  } = useOfferAnalytics(from ? { from } : undefined);
  const analytics = analyticsRes?.data;
  const counts = analytics?.funnel ?? EMPTY_FUNNEL;
  const avgDaysToAccept = analytics?.avg_days_to_accept ?? null;

  const { data: stageRes, isFetching: isLoadingStage } = useOffers(
    selectedStage
      ? { stage: selectedStage, sent_from: from, limit: STAGE_LIST_LIMIT, page: 1 }
      : undefined,
    { enabled: !!selectedStage },
  );
  const selectedOffers = useMemo(() => stageRes?.data?.data ?? [], [stageRes]);
  const selectedTotal = stageRes?.data?.meta?.total ?? selectedOffers.length;

  const toggleStage = (stage: StageKey) =>
    setSelectedStage((current) => (current === stage ? null : stage));

  const header = (
    <PageHeader
      title="Offer analytics"
      subtitle="How offers move from sent to joined."
      actions={
        <Select
          className={styles.rangeSelect}
          options={RANGE_OPTIONS}
          value={range}
          onChange={(value) => {
            setRange(value as RangeKey);
            setSelectedStage(null);
          }}
          labelPrefix="Period: "
        />
      }
    />
  );

  if (isLoading) {
    return (
      <div className={styles.page}>
        {header}
        <div className={styles.loading}>
          <Loader size="md" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        {header}
        <ErrorState title="Couldn't load offer analytics" onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {header}

      {counts.sent === 0 ? (
        <NoDataFound
          title="No offers sent in this period"
          description="Send an offer, or pick a longer period."
          buttonText={range !== 'all' ? 'Show all time' : undefined}
          onButtonClick={range !== 'all' ? () => setRange('all') : undefined}
        />
      ) : (
        <>
          <div className={styles.kpiRow}>
            <Kpi
              label="Offers sent"
              value={counts.sent}
              onClick={() => toggleStage('sent')}
              isActive={selectedStage === 'sent'}
            />
            <Kpi
              label="Acceptance rate"
              value={`${pct(counts.accepted, counts.sent)}%`}
              hint={`${counts.accepted} of ${counts.sent} accepted`}
              onClick={() => toggleStage('accepted')}
              isActive={selectedStage === 'accepted'}
            />
            <Kpi
              label="Avg. days to accept"
              value={avgDaysToAccept ?? '—'}
              hint={avgDaysToAccept != null ? 'From sent to accepted' : 'No acceptances yet'}
            />
            <Kpi
              label="Awaiting response"
              value={counts.awaiting}
              onClick={() => toggleStage('awaiting')}
              isActive={selectedStage === 'awaiting'}
            />
          </div>

          <section className={styles.chartCard} aria-labelledby="funnel-title">
            <h3 id="funnel-title" className={styles.cardTitle}>
              Funnel
            </h3>
            <p className={styles.cardHint}>
              Share of offers sent in this period. Click a stage to see the offers.
            </p>
            <div className={styles.funnel}>
              {FUNNEL.map((stage) => {
                const share = pct(counts[stage], counts.sent);
                return (
                  <button
                    key={stage}
                    type="button"
                    className={`${styles.funnelRow} ${selectedStage === stage ? styles.funnelRowActive : ''}`}
                    onClick={() => toggleStage(stage)}
                    aria-pressed={selectedStage === stage}
                  >
                    <span className={styles.funnelLabel}>{STAGE_LABELS[stage]}</span>
                    <span className={styles.funnelTrack}>
                      <span className={styles.funnelFill} style={{ width: `${share}%` }} />
                    </span>
                    <span className={styles.funnelCount}>{counts[stage]}</span>
                    <span className={styles.funnelPct}>{share}%</span>
                  </button>
                );
              })}
            </div>
          </section>

          {selectedStage && (
            <section className={styles.chartCard} aria-labelledby="stage-list-title">
              <h3 id="stage-list-title" className={styles.cardTitle}>
                {STAGE_LABELS[selectedStage]} ({counts[selectedStage]})
              </h3>
              {selectedTotal > selectedOffers.length && (
                <p className={styles.cardHint}>
                  Showing the {selectedOffers.length} most recently updated.
                </p>
              )}
              <DataTable
                columns={columns}
                data={selectedOffers}
                isLoading={isLoadingStage}
                emptyMessage="No offers at this stage."
                onRowClick={(offer: Offer) =>
                  navigate(`/offer-management/offers/${offer.id}`, {
                    state: { from: '/offer-management/analytics', fromLabel: 'Back to analytics' },
                  })
                }
              />
            </section>
          )}
        </>
      )}
    </div>
  );
};

const Kpi = ({
  label,
  value,
  hint,
  onClick,
  isActive,
}: {
  label: string;
  value: string | number;
  hint?: string;
  onClick?: () => void;
  isActive?: boolean;
}) => {
  const content = (
    <>
      <span className={styles.kpiLabel}>{label}</span>
      <span className={styles.kpiValue}>{value}</span>
      {hint && <span className={styles.kpiHint}>{hint}</span>}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={`${styles.kpi} ${styles.kpiClickable} ${isActive ? styles.kpiActive : ''}`}
      onClick={onClick}
      aria-pressed={isActive}
    >
      {content}
    </button>
  ) : (
    <div className={styles.kpi}>{content}</div>
  );
};

export default OfferAnalyticsPage;
