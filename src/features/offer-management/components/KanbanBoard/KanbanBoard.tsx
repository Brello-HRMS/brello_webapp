import React, { useCallback } from 'react';

import {
  KanbanBoard as GenericKanbanBoard,
  type KanbanColumnDef,
} from '../../../../components/common/Kanban/KanbanBoard';

import { KanbanCard } from './KanbanCard';

import type { OfferCandidate, Offer } from '../../types/offerTypes';

interface CandidateRow {
  id: string;
  candidate: OfferCandidate;
  offer: Offer | null;
}

interface KanbanBoardProps {
  rows: CandidateRow[];
  onCreateOffer: (candidate: OfferCandidate) => void;
  onViewOffer: (offer: Offer) => void;
}

const COLUMNS: KanbanColumnDef[] = [
  { id: 'no_offer', title: 'No offer yet', color: 'var(--color-gray-500)' },
  { id: 'drafting', title: 'Drafting', color: 'var(--color-primary-400)' },
  { id: 'sent', title: 'Sent / viewed', color: 'var(--color-primary-600)' },
  { id: 'negotiating', title: 'Negotiating', color: 'var(--color-warning-500)' },
  { id: 'accepted', title: 'Accepted / joined', color: 'var(--color-success-500)' },
  { id: 'closed', title: 'Declined / expired', color: 'var(--color-error-500)' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ rows, onCreateOffer, onViewOffer }) => {
  const getColumnId = useCallback((row: CandidateRow): string => {
    const o = row.offer;
    if (!o) return 'no_offer';
    if (['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(o.offer_status)) return 'drafting';
    if (['SENT', 'VIEWED'].includes(o.offer_status)) return 'sent';
    if (o.offer_status === 'NEGOTIATING') return 'negotiating';
    if (['ACCEPTED', 'SYNCED'].includes(o.offer_status)) return 'accepted';
    if (['REJECTED', 'EXPIRED', 'WITHDRAWN'].includes(o.offer_status)) return 'closed';
    return 'no_offer';
  }, []);

  return (
    <GenericKanbanBoard<CandidateRow>
      columns={COLUMNS}
      items={rows}
      getItemId={(row) => row.candidate.id}
      getColumnId={getColumnId}
      renderCard={(row) => (
        <KanbanCard
          candidate={row.candidate}
          offer={row.offer}
          onClick={() => {
            if (row.offer) {
              onViewOffer(row.offer);
            } else {
              onCreateOffer(row.candidate);
            }
          }}
        />
      )}
      emptyStateText="No candidates in this stage"
    />
  );
};
