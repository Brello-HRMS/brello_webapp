import type { ApprovalChainItem, Offer } from '../types/offerTypes';

/**
 * Chain entries that apply to an offer — mirrors applicableApprovalChain() in
 * brello_server's OfferApprovalService: entries without a CTC threshold always
 * apply; thresholded ones only when the annual CTC is strictly above it.
 */
export const applicableApprovalChain = (
  chain: ApprovalChainItem[] | null | undefined,
  ctcAnnual: number | string | null | undefined,
): ApprovalChainItem[] => {
  const ctc =
    ctcAnnual === null || ctcAnnual === undefined || ctcAnnual === '' ? null : Number(ctcAnnual);
  return (chain ?? []).filter((item) => {
    if (!item?.role_name && !item?.role_id) return false;
    const threshold = item.requires_at_ctc_above;
    if (threshold === null || threshold === undefined) return true;
    return ctc !== null && !Number.isNaN(ctc) && ctc > Number(threshold);
  });
};

/**
 * Whether "Send" will go to approvers first. Only a first send of a draft
 * needs approval; an APPROVED (or already sent) offer goes to the candidate.
 */
export const sendNeedsApproval = (
  offer: Pick<Offer, 'offer_status' | 'sent_at' | 'requires_approval'> | null | undefined,
  chain: ApprovalChainItem[] | null | undefined,
  ctcAnnual: number | string | null | undefined,
): boolean => {
  if (offer && (offer.offer_status !== 'DRAFT' || offer.sent_at)) return false;
  if (offer?.requires_approval) return true;
  return applicableApprovalChain(chain, ctcAnnual).length > 0;
};
