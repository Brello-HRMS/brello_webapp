import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { DataTable, ErrorState, NoDataFound, PageHeader, Select } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { OfferStatusBadge } from '../../features/offer-management/components/OfferStatusBadge/OfferStatusBadge';
import { useOffers } from '../../features/offer-management/hooks/useOffers';

import styles from './OfferAnalyticsPage.module.scss';

import type { ColumnDef } from '@tanstack/react-table';
import type { Offer, OfferStatus } from '../../features/offer-management/types/offerTypes';

/**
 * Offer analytics, computed from the offers themselves so it can be filtered
 * by date. GET /offer-management/analytics only returns all-time totals, so it
 * can't answer "how did we do this quarter".
 */

const OFFER_FETCH_LIMIT = 200;

type RangeKey = '30' | '90' | '365' | 'all';
const RANGE_OPTIONS: { label: string; value: RangeKey }[] = [
  { label: 'Last 30 days', value: '30' },
  { label: 'Last 90 days', value: '90' },
  { label: 'Last 12 months', value: '365' },
  { label: 'All time', value: 'all' },
];

type StageKey = 'sent' | 'viewed' | 'accepted' | 'joined' | 'awaiting';

const NOT_SENT: OfferStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'];
const SEEN: OfferStatus[] = ['VIEWED', 'NEGOTIATING', 'ACCEPTED', 'REJECTED', 'SYNCED'];
const ACCEPTED: OfferStatus[] = ['ACCEPTED', 'SYNCED'];
const AWAITING: OfferStatus[] = ['SENT', 'VIEWED', 'NEGOTIATING'];

const sentDate = (o: Offer) => (o.sent_at ? new Date(o.sent_at) : new Date(o.created_at));

const isViewed = (o: Offer) => !!o.viewed_at || SEEN.includes(o.offer_status);
const isAccepted = (o: Offer) => !!o.accepted_at || ACCEPTED.includes(o.offer_status);
const isJoined = (o: Offer) => !!o.synced_at || o.offer_status === 'SYNCED';

const STAGE_FILTERS: Record<StageKey, (o: Offer) => boolean> = {
  sent: () => true,
  viewed: isViewed,
  accepted: isAccepted,
  joined: isJoined,
  awaiting: (o) => AWAITING.includes(o.offer_status),
};

const STAGE_LABELS: Record<StageKey, string> = {
  sent: 'Sent',
  viewed: 'Viewed',
  accepted: 'Accepted',
  joined: 'Joined',
  awaiting: 'Awaiting response',
};

const FUNNEL: StageKey[] = ['sent', 'viewed', 'accepted', 'joined'];

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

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
    cell: ({ row }) => sentDate(row.original).toLocaleDateString(),
  },
];

const OfferAnalyticsPage = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKey>('90');
  const [selectedStage, setSelectedStage] = useState<StageKey | null>(null);

  const { data: response, isLoading, isError, refetch } = useOffers({ limit: OFFER_FETCH_LIMIT });
  const allOffers = useMemo(() => response?.data?.data ?? [], [response]);
  const totalOffers = response?.data?.meta?.total ?? allOffers.length;

  // Fixed for the life of the page so the period doesn't drift between renders.
  const [now] = useState(() => Date.now());

  const sentOffers = useMemo(() => {
    const since = range === 'all' ? null : now - Number(range) * 24 * 60 * 60 * 1000;
    return allOffers.filter(
      (o) => !NOT_SENT.includes(o.offer_status) && (!since || sentDate(o).getTime() >= since),
    );
  }, [allOffers, range, now]);

  const counts = useMemo(() => {
    const result = {} as Record<StageKey, number>;
    (Object.keys(STAGE_FILTERS) as StageKey[]).forEach((key) => {
      result[key] = sentOffers.filter(STAGE_FILTERS[key]).length;
    });
    return result;
  }, [sentOffers]);

  const avgDaysToAccept = useMemo(() => {
    const durations = sentOffers
      .filter((o) => o.accepted_at && o.sent_at)
      .map(
        (o) =>
          (new Date(o.accepted_at!).getTime() - new Date(o.sent_at!).getTime()) /
          (24 * 60 * 60 * 1000),
      );
    if (durations.length === 0) return null;
    return Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10;
  }, [sentOffers]);

  const selectedOffers = useMemo(
    () => (selectedStage ? sentOffers.filter(STAGE_FILTERS[selectedStage]) : []),
    [sentOffers, selectedStage],
  );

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

      {totalOffers > allOffers.length && (
        <p className={styles.note}>Based on the {allOffers.length} most recently updated offers.</p>
      )}

      {sentOffers.length === 0 ? (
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
                {STAGE_LABELS[selectedStage]} ({selectedOffers.length})
              </h3>
              <DataTable
                columns={columns}
                data={selectedOffers}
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
