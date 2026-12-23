import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Send,
  Ban,
  Calendar,
  User,
  Clock,
  FileText,
  MessageSquare,
  MessageSquareWarning,
  Activity,
  Pencil,
  Download,
  FolderOpen,
  MoreHorizontal,
  Link2,
  ShieldCheck,
} from 'lucide-react';

import { Button, ErrorState, Popover, WarningModal } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { OfferStatusBadge } from '../../features/offer-management/components/OfferStatusBadge/OfferStatusBadge';
import { OfferVersions } from '../../features/offer-management/components/OfferVersions/OfferVersions';
import { OfferEmployeeSyncWizard } from '../../features/offer-management/components/OfferEmployeeSyncWizard/OfferEmployeeSyncWizard';
import {
  useOffer,
  useWithdrawOffer,
  useSendOffer,
  useOfferTimeline,
  useOfferVersions,
  useExtendOfferExpiry,
  useOfferApprovalSteps,
} from '../../features/offer-management/hooks/useOffers';
import { useOfferCandidate } from '../../features/offer-management/hooks/useOfferCandidates';
import { ModuleCode } from '../../enum/modules';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { extendExpirySchema } from '../../features/offer-management/validation/offerSchemas';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import styles from './OfferDetailPage.module.scss';

import type { PopoverAction } from '../../components/common';
import type {
  OfferApprovalStep,
  OfferStatus,
  OfferTimeline as TimelineItem,
} from '../../features/offer-management/types/offerTypes';

// Mirrors the backend's assertOpenForResponse() (offer-portal.service.ts) — once an offer
// reaches one of these statuses the expiry date no longer applies, even if `expires_at`
// is still set on old records.
const CLOSED_STATUSES: OfferStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'SYNCED'];

const APPROVAL_STATUS_LABELS: Record<OfferApprovalStep['approval_status'], string> = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SKIPPED: 'Skipped',
};

interface BackState {
  from?: string;
  fromLabel?: string;
}

const OfferDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const backState = (location.state ?? {}) as BackState;
  const backTo = backState.from ?? '/offer-management/candidate';
  const backLabel = backState.fromLabel ?? 'Back to candidates';

  const { hasCreateAccess, hasEditAccess } = useModuleAccess(ModuleCode.OFFER_CANDIDATES);

  const { data: offerResponse, isLoading, isError, refetch } = useOffer(id!);
  const offer = offerResponse?.data;

  const { data: candidateResponse } = useOfferCandidate(offer?.candidate_id ?? '');
  const candidate = candidateResponse?.data;
  useBreadcrumbLabel(
    id,
    candidate ? `Offer · ${candidate.first_name} ${candidate.last_name}` : null,
  );

  const { data: timelineResponse } = useOfferTimeline(id!);
  const timeline = timelineResponse?.data ?? [];

  const { data: versionsResponse } = useOfferVersions(id!);
  const versions = versionsResponse?.data ?? [];
  const negotiatingVersion = versions.find(
    (v) => v.candidate_response === 'changes_requested' && v.negotiation_request,
  );

  const { mutate: sendOffer, isPending: isSending } = useSendOffer();
  const { mutate: withdrawOffer, isPending: isWithdrawing } = useWithdrawOffer();
  const { mutate: extendExpiry, isPending: isExtending } = useExtendOfferExpiry();
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [showSyncWizard, setShowSyncWizard] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'versions'>('overview');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isConfirmingSend, setIsConfirmingSend] = useState(false);

  const showApproval =
    !!offer &&
    (offer.requires_approval || ['PENDING_APPROVAL', 'APPROVED'].includes(offer.offer_status));
  const { data: approvalStepsResponse } = useOfferApprovalSteps(id!, showApproval);
  const approvalSteps = approvalStepsResponse?.data ?? [];

  const {
    register: registerExtend,
    handleSubmit: handleExtendSubmit,
    reset: resetExtend,
  } = useForm<{ extra_days: number }>({
    resolver: zodResolver(z.object({ extra_days: extendExpirySchema })),
    defaultValues: { extra_days: 7 },
  });

  const {
    register: registerWithdraw,
    watch: watchWithdraw,
    handleSubmit: handleWithdrawSubmit,
    reset: resetWithdraw,
  } = useForm<{ reason: string }>({
    defaultValues: { reason: '' },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const withdrawReason = watchWithdraw('reason');

  if (isLoading)
    return (
      <div className={styles.loading}>
        <Loader size="md" />
      </div>
    );
  if (isError || !offer) {
    return (
      <ErrorState
        title="Couldn't load this offer"
        description="It may have been removed, or the connection dropped."
        onRetry={() => refetch()}
      >
        <Button variant="outline" onClick={() => navigate(backTo)}>
          {backLabel}
        </Button>
      </ErrorState>
    );
  }

  // Mirrors the backend's assertSendable() (offer-lifecycle.service.ts) — anything not
  // ACCEPTED/SYNCED/WITHDRAWN/REJECTED/EXPIRED/PENDING_APPROVAL can be (re)sent, which is
  // how a negotiated offer gets revised and resent as a new version.
  const canSend = ['DRAFT', 'APPROVED', 'SENT', 'VIEWED', 'NEGOTIATING'].includes(
    offer.offer_status,
  );
  const canEdit = canSend;
  const canWithdraw = !['ACCEPTED', 'SYNCED', 'WITHDRAWN'].includes(offer.offer_status);
  const canExtend = ['SENT', 'VIEWED', 'NEGOTIATING', 'EXPIRED'].includes(offer.offer_status);

  const candidateName = candidate ? `${candidate.first_name} ${candidate.last_name}` : '—';

  const currentVersion = versions.find((v) => v.is_active) ?? versions[0];
  const letterUrl = resolveAssetUrl(currentVersion?.accepted_pdf_url ?? currentVersion?.pdf_url);
  const isOpenForCandidate = ['SENT', 'VIEWED', 'NEGOTIATING', 'ACCEPTED'].includes(
    offer.offer_status,
  );
  const candidateLink =
    currentVersion?.access_token && isOpenForCandidate
      ? `${window.location.origin}/offer/portal/${currentVersion.access_token}`
      : null;
  const isResend = !!offer.offer_number && offer.offer_status !== 'DRAFT';
  // The org's approval chain covers this offer: "Send" goes to the approvers first.
  const needsApproval = !!offer.approval_required;
  const sendLabel = needsApproval ? 'Send for approval' : isResend ? 'Resend offer' : 'Send offer';

  const copyCandidateLink = async () => {
    if (!candidateLink) return;
    try {
      await navigator.clipboard.writeText(candidateLink);
      showToast('Candidate link copied', 'success');
    } catch {
      showToast("Couldn't copy the link", 'error');
    }
  };

  const confirmSend = () => {
    sendOffer({ id: offer.id }, { onSettled: () => setIsConfirmingSend(false) });
  };

  // ── One primary action, chosen by status; everything else lives in "⋯" ──
  type ActionKey = 'send' | 'edit' | 'extend' | 'sync';
  const primaryKey: ActionKey | null = (() => {
    switch (offer.offer_status) {
      case 'DRAFT':
      case 'APPROVED':
      case 'SENT':
      case 'VIEWED':
        return hasCreateAccess ? 'send' : null;
      case 'NEGOTIATING':
        return hasEditAccess ? 'edit' : null;
      case 'EXPIRED':
        return 'extend';
      case 'ACCEPTED':
        return hasEditAccess ? 'sync' : null;
      default:
        return null;
    }
  })();

  const goToEdit = () => navigate(`/offer-management/offers/${offer.id}/edit`);

  const primaryButton = (() => {
    switch (primaryKey) {
      case 'send':
        return (
          <Button variant="primary" onClick={() => setIsConfirmingSend(true)} disabled={isSending}>
            <Send size={15} /> {sendLabel}
          </Button>
        );
      case 'edit':
        return (
          <Button variant="primary" onClick={goToEdit}>
            <Pencil size={15} /> Revise offer
          </Button>
        );
      case 'extend':
        return (
          <Button variant="primary" onClick={() => setShowExtendModal(true)}>
            <Calendar size={15} /> Extend expiry
          </Button>
        );
      case 'sync':
        return (
          <Button variant="primary" onClick={() => setShowSyncWizard(true)}>
            <User size={15} /> Add as employee
          </Button>
        );
      default:
        return null;
    }
  })();

  const menuItems = (
    [
      canEdit && hasEditAccess && primaryKey !== 'edit'
        ? { icon: <Pencil size={14} />, title: 'Edit offer', action: goToEdit }
        : null,
      canSend && hasCreateAccess && primaryKey !== 'send'
        ? {
            icon: <Send size={14} />,
            title: sendLabel,
            action: () => setIsConfirmingSend(true),
          }
        : null,
      canExtend && primaryKey !== 'extend'
        ? {
            icon: <Calendar size={14} />,
            title: 'Extend expiry',
            action: () => setShowExtendModal(true),
          }
        : null,
      candidateLink
        ? {
            icon: <Link2 size={14} />,
            title: 'Copy candidate link',
            action: () => void copyCandidateLink(),
          }
        : null,
      letterUrl
        ? {
            icon: <FileText size={14} />,
            title: 'View letter',
            action: () => window.open(letterUrl, '_blank', 'noopener'),
          }
        : null,
      canWithdraw && hasEditAccess
        ? {
            icon: <Ban size={14} />,
            title: 'Withdraw offer',
            action: () => setShowWithdrawModal(true),
            className: styles.dangerItem,
          }
        : null,
    ] as (PopoverAction | null)[]
  ).filter((item): item is PopoverAction => item !== null);

  const currentApprovalStep = approvalSteps.find(
    (step) => step.step_order === offer.current_approval_step,
  );

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.back} onClick={() => navigate(backTo)}>
          <ArrowLeft size={16} /> {backLabel}
        </button>
      </div>

      <div className={styles.header}>
        <div>
          <div className={styles.offerNumber}>{offer.offer_number ?? 'Draft (not yet sent)'}</div>
          <h1 className={styles.title}>{offer.position ?? 'Untitled offer'}</h1>
          <div className={styles.meta}>
            <OfferStatusBadge status={offer.offer_status} />
            {offer.expires_at && !CLOSED_STATUSES.includes(offer.offer_status) && (
              <span className={styles.expiry}>
                <Clock size={13} />
                Expires {new Date(offer.expires_at).toLocaleDateString()}
              </span>
            )}
            {offer.offer_status === 'PENDING_APPROVAL' && currentApprovalStep && (
              <span className={styles.expiry}>
                <ShieldCheck size={13} />
                Waiting on {currentApprovalStep.role_name}
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          {primaryButton}
          {menuItems.length > 0 && (
            <Popover
              isOpen={isMenuOpen}
              setIsOpen={setIsMenuOpen}
              items={menuItems}
              dropdownClassName={styles.menu}
              trigger={
                <Button variant="outline" aria-label="More actions" aria-haspopup="menu">
                  <MoreHorizontal size={16} />
                </Button>
              }
            />
          )}
        </div>
      </div>

      <div className={styles.tabsContainer}>
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'versions', label: 'Versions' },
        ].map((tab) => (
          <button
            key={tab.id}
            className={`${styles.tabButton} ${activeTab === tab.id ? styles.active : ''}`}
            onClick={() => setActiveTab(tab.id as 'overview' | 'versions')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className={styles.body}>
          {/* Left column */}
          <div className={styles.mainCol}>
            <InfoCard title="Candidate" icon={<User size={16} />}>
              <div className={styles.candidateInfo}>
                <div className={styles.avatar}>
                  {candidate?.first_name?.[0]}
                  {candidate?.last_name?.[0]}
                </div>
                <div>
                  <div className={styles.candidateName}>{candidateName}</div>
                  {candidate?.email && (
                    <div className={styles.candidateEmail}>{candidate.email}</div>
                  )}
                </div>
              </div>
              {(letterUrl || candidateLink) && (
                <div className={styles.quickLinks}>
                  {letterUrl && (
                    <a
                      className={styles.quickLink}
                      href={letterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FileText size={14} /> View letter
                    </a>
                  )}
                  {candidateLink && (
                    <button type="button" className={styles.quickLink} onClick={copyCandidateLink}>
                      <Link2 size={14} /> Copy candidate link
                    </button>
                  )}
                </div>
              )}
            </InfoCard>

            {showApproval && approvalSteps.length > 0 && (
              <InfoCard title="Approval" icon={<ShieldCheck size={16} />}>
                <ol className={styles.approvalList}>
                  {approvalSteps.map((step) => {
                    const isCurrent =
                      offer.offer_status === 'PENDING_APPROVAL' &&
                      step.step_order === offer.current_approval_step;
                    return (
                      <li
                        key={step.id}
                        className={`${styles.approvalStep} ${isCurrent ? styles.approvalCurrent : ''}`}
                      >
                        <span className={styles.approvalRole}>
                          {step.step_order}. {step.role_name}
                        </span>
                        <span
                          className={`${styles.approvalStatus} ${styles[`approval${step.approval_status}`] ?? ''}`}
                        >
                          {isCurrent ? 'Waiting now' : APPROVAL_STATUS_LABELS[step.approval_status]}
                          {step.actioned_at &&
                            ` · ${new Date(step.actioned_at).toLocaleDateString()}`}
                        </span>
                        {step.comment && <p className={styles.approvalComment}>{step.comment}</p>}
                      </li>
                    );
                  })}
                </ol>
              </InfoCard>
            )}

            <InfoCard title="Offer details" icon={<FileText size={16} />}>
              <dl className={styles.dl}>
                <DetailRow label="Position" value={offer.position} />
                <DetailRow
                  label="Employment type"
                  value={offer.employment_type?.replace('_', ' ')}
                />
                <DetailRow label="Work Mode" value={offer.work_mode} />
                <DetailRow label="Location" value={offer.work_location} />
                <DetailRow
                  label="Joining date"
                  value={
                    offer.joining_date ? new Date(offer.joining_date).toLocaleDateString() : null
                  }
                />
                <DetailRow
                  label="Probation"
                  value={offer.probation_days ? `${offer.probation_days} days` : null}
                />
                <DetailRow
                  label="Notice period"
                  value={offer.notice_period_days ? `${offer.notice_period_days} days` : null}
                />
              </dl>
            </InfoCard>

            <InfoCard title="Compensation" icon={<Activity size={16} />}>
              <dl className={styles.dl}>
                <DetailRow
                  label="Annual CTC"
                  value={
                    offer.ctc_annual ? `₹${Number(offer.ctc_annual).toLocaleString('en-IN')}` : null
                  }
                />
                <DetailRow
                  label="Monthly take-home"
                  value={
                    offer.monthly_take_home
                      ? `₹${Number(offer.monthly_take_home).toLocaleString('en-IN')}`
                      : null
                  }
                />
              </dl>
              {offer.salary_components.length > 0 && (
                <table className={styles.salaryTable}>
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th>Type</th>
                      <th className={styles.right}>Monthly</th>
                      <th className={styles.right}>Annual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offer.salary_components.map((c, i) => (
                      <tr key={i}>
                        <td>{c.name}</td>
                        <td className={styles.dim}>{c.type}</td>
                        <td className={styles.right}>
                          ₹{Math.round(c.amount / 12).toLocaleString('en-IN')}
                        </td>
                        <td className={styles.right}>₹{c.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </InfoCard>

            {negotiatingVersion?.negotiation_request && (
              <InfoCard
                title="Candidate requested changes"
                icon={<MessageSquareWarning size={16} />}
              >
                <dl className={styles.dl}>
                  {negotiatingVersion.negotiation_request.expected_salary != null && (
                    <DetailRow
                      label="Expected salary (annual)"
                      value={`₹${Number(
                        negotiatingVersion.negotiation_request.expected_salary,
                      ).toLocaleString('en-IN')}`}
                    />
                  )}
                  {negotiatingVersion.negotiation_request.preferred_joining_date && (
                    <DetailRow
                      label="Preferred joining date"
                      value={new Date(
                        negotiatingVersion.negotiation_request.preferred_joining_date,
                      ).toLocaleDateString()}
                    />
                  )}
                </dl>
                {negotiatingVersion.negotiation_request.comments && (
                  <p className={styles.feedback}>
                    {negotiatingVersion.negotiation_request.comments}
                  </p>
                )}
                <p className={`${styles.feedback} ${styles.feedbackMeta}`}>
                  Requested on {new Date(negotiatingVersion.responded_at!).toLocaleString()} for
                  Version {negotiatingVersion.version_number}. Use "Revise offer" to send a new
                  version, or see the Versions tab for the full history.
                </p>
              </InfoCard>
            )}

            {offer.rejection_reason && (
              <InfoCard title="Candidate feedback" icon={<MessageSquare size={16} />}>
                <p className={styles.feedback}>
                  <strong>Reason:</strong> {offer.rejection_reason}
                </p>
                {offer.candidate_comment && (
                  <p className={styles.feedback}>{offer.candidate_comment}</p>
                )}
              </InfoCard>
            )}

            {candidate?.onboarding_documents && candidate.onboarding_documents.length > 0 && (
              <InfoCard title="Pre-onboarding documents" icon={<FolderOpen size={16} />}>
                <div className={styles.documentList}>
                  {candidate.onboarding_documents.map((doc, idx) => (
                    <div key={idx} className={styles.documentItem}>
                      <div className={styles.documentInfo}>
                        <FileText size={16} className={styles.documentIcon} />
                        <div>
                          <p className={styles.documentName}>{doc.name}</p>
                          <p className={styles.documentMeta}>
                            Uploaded: {new Date(doc.uploaded_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`${doc.url}&download=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.downloadBtn}
                      >
                        <Download size={14} /> Download
                      </a>
                    </div>
                  ))}
                </div>
              </InfoCard>
            )}
          </div>

          {/* Timeline column */}
          <div className={styles.timelineCol}>
            <div className={styles.timelineHeader}>
              <Clock size={16} /> Activity
            </div>
            <div className={styles.timeline}>
              {timeline.length === 0 ? (
                <p className={styles.emptyTimeline}>No activity yet.</p>
              ) : (
                timeline.map((entry) => <TimelineCard key={entry.id} entry={entry} />)
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'versions' && (
        <div className={styles.body}>
          <div className={styles.mainCol}>
            <OfferVersions offerId={offer.id} />
          </div>
        </div>
      )}

      {/* Extend Expiry Modal */}
      {showExtendModal && (
        <div className={styles.overlay}>
          <form
            className={styles.modal}
            onSubmit={handleExtendSubmit(
              (data) => {
                extendExpiry(
                  { id: offer.id, params: { extra_days: data.extra_days } },
                  {
                    onSuccess: () => {
                      resetExtend({ extra_days: 7 });
                      setShowExtendModal(false);
                    },
                  },
                );
              },
              (errs) => {
                showToast(errs.extra_days?.message || 'Enter 1-60 days', 'error');
              },
            )}
          >
            <h3>Extend expiry</h3>
            <p>How many days would you like to extend the expiry by?</p>
            <input
              type="number"
              className={styles.input}
              min="1"
              max="60"
              {...registerExtend('extra_days', { valueAsNumber: true })}
            />
            <div className={styles.modalActions}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowExtendModal(false)}
                disabled={isExtending}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={isExtending}>
                {isExtending ? 'Extending...' : 'Confirm'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Withdraw modal */}
      {showWithdrawModal && (
        <div className={styles.overlay}>
          <form
            className={styles.modal}
            onSubmit={handleWithdrawSubmit((data) => {
              const trimmed = data.reason.trim();
              if (!trimmed) return;
              withdrawOffer(
                { id: offer.id, params: { reason: trimmed } },
                {
                  onSuccess: () => {
                    resetWithdraw({ reason: '' });
                    setShowWithdrawModal(false);
                  },
                },
              );
            })}
          >
            <h3>Withdraw offer</h3>
            <p>Please provide a reason for withdrawing this offer:</p>
            <textarea
              className={styles.textarea}
              placeholder="e.g. Role no longer available..."
              {...registerWithdraw('reason')}
            />
            <div className={styles.modalActions}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowWithdrawModal(false)}
                disabled={isWithdrawing}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={!withdrawReason?.trim() || isWithdrawing}
              >
                {isWithdrawing ? 'Withdrawing...' : 'Withdraw offer'}
              </Button>
            </div>
          </form>
        </div>
      )}
      <WarningModal
        isOpen={isConfirmingSend}
        onClose={() => setIsConfirmingSend(false)}
        title={
          needsApproval
            ? 'Send this offer for approval?'
            : isResend
              ? 'Resend this offer?'
              : 'Send this offer?'
        }
        description={
          needsApproval
            ? `Your organisation needs this offer approved first. It goes to the approvers in order; once everyone approves, you can send it to ${candidateName}.`
            : `${candidateName}${candidate?.email ? ` (${candidate.email})` : ''} will get an email with a link to ${
                isResend ? 'the latest version of ' : ''
              }the offer${offer.position ? ` for ${offer.position}` : ''}${
                offer.ctc_annual
                  ? ` at ₹${Number(offer.ctc_annual).toLocaleString('en-IN')} a year`
                  : ''
              }.`
        }
        actionLabel={isSending ? 'Sending…' : sendLabel}
        actionVariant="primary"
        onAction={confirmSend}
        isActionLoading={isSending}
      />

      {showSyncWizard && candidate && (
        <OfferEmployeeSyncWizard
          open
          offer={offer}
          candidate={candidate}
          onClose={() => setShowSyncWizard(false)}
        />
      )}
    </div>
  );
};

// ── Sub-components ─────────────────────────────────────────────────────────────

const InfoCard = ({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className={styles.card}>
    <div className={styles.cardTitle}>
      {icon}
      {title}
    </div>
    {children}
  </div>
);

const DetailRow = ({ label, value }: { label: string; value?: string | null }) => (
  <div className={styles.detailRow}>
    <dt>{label}</dt>
    <dd>{value ?? <span className={styles.dim}>—</span>}</dd>
  </div>
);

const TimelineCard = ({ entry }: { entry: TimelineItem }) => (
  <div className={styles.timelineEntry}>
    <div className={styles.timelineDot} />
    <div className={styles.timelineContent}>
      <p className={styles.timelineLabel}>{entry.label}</p>
      <p className={styles.timelineTime}>
        {new Date(entry.created_at).toLocaleString()}
        {entry.actor_name && ` · ${entry.actor_name}`}
      </p>
    </div>
  </div>
);

export default OfferDetailPage;
