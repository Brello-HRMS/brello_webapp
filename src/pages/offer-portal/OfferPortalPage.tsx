import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  CheckCircle,
  XCircle,
  MessageSquare,
  FileText,
  Loader2,
  Download,
  Clock,
  ExternalLink,
  Ban,
  Link2Off,
  RotateCw,
} from 'lucide-react';

import {
  getPortalOffer,
  acceptOffer,
  rejectOffer,
  requestOfferChanges,
} from '../../features/offer-management/api/offerPortal.api';
import { resolveAssetUrl } from '../../utils/assetUrl';
import {
  portalNegotiateSchema,
  portalRejectSchema,
} from '../../features/offer-management/validation/offerSchemas';

import { OnboardingDocumentUpload } from './OnboardingDocumentUpload';
import styles from './OfferPortalPage.module.scss';

import type {
  OfferPortalData,
  OfferPortalPolicy,
  OfferStatus,
} from '../../features/offer-management/types/offerTypes';

type PortalNegotiateFormData = z.infer<typeof portalNegotiateSchema>;
type PortalRejectFormData = z.infer<typeof portalRejectSchema>;

const DECLINE_REASONS = [
  'Accepted another offer',
  'Compensation',
  'Role or responsibilities',
  'Location or work mode',
  'Joining date',
  'Personal reasons',
  'Other',
];

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizePolicyHtml = (html: string): string =>
  html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, '');

const withDownloadFlag = (url: string) => `${url}${url.includes('?') ? '&' : '?'}download=1`;

const formatINR = (amount: number | string) => `₹${Number(amount).toLocaleString('en-IN')}`;
const formatDate = (value: string | Date) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

const EMPLOYMENT_LABELS: Record<string, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  CONSULTANT: 'Consultant',
};

const WORK_MODE_LABELS: Record<string, string> = {
  ONSITE: 'Onsite',
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
};

/** Candidate-facing wording for an offer that can no longer be answered. */
const CLOSED_MESSAGES: Partial<Record<OfferStatus, string>> = {
  ACCEPTED: 'You accepted this offer. We’ll be in touch about next steps.',
  SYNCED: 'You accepted this offer. We’ll be in touch about next steps.',
  REJECTED: 'You declined this offer. Thank you for letting us know.',
  WITHDRAWN: 'This offer has been withdrawn.',
  EXPIRED:
    'This offer has expired. If you’re still interested, please contact the person who sent it.',
};

type LinkProblem = 'expired' | 'withdrawn' | 'superseded' | 'not_found' | 'network';

/** The portal API answers 403/404 with a message; turn it into something a candidate can act on. */
const classifyError = (err: unknown): LinkProblem => {
  const e = err as { response?: { status?: number; data?: { message?: string } } };
  if (!e?.response) return 'network';
  const message = (e.response.data?.message ?? '').toLowerCase();
  if (message.includes('withdrawn')) return 'withdrawn';
  if (message.includes('link has expired')) return 'expired';
  if (message.includes('invalid or expired')) return 'superseded';
  return 'not_found';
};

const LINK_PROBLEMS: Record<LinkProblem, { title: string; body: string }> = {
  expired: {
    title: 'This offer link has expired',
    body: 'The time to respond has passed. If you’re still interested, please contact the person who sent you the offer.',
  },
  withdrawn: {
    title: 'This offer was withdrawn',
    body: 'The employer has withdrawn this offer. Please contact them if you have questions.',
  },
  superseded: {
    title: 'This link is no longer active',
    body: 'You may have been sent an updated offer — please open the link in the most recent email you received.',
  },
  not_found: {
    title: 'We couldn’t find this offer',
    body: 'Please check that you opened the full link from your email.',
  },
  network: {
    title: 'We couldn’t load your offer',
    body: 'Check your internet connection and try again.',
  },
};

type PortalView = 'offer' | 'accept_confirm' | 'reject_form' | 'negotiate_form' | 'done';
type DoneOutcome = 'accepted' | 'rejected' | 'negotiated';

const OfferPortalPage = () => {
  const { token } = useParams<{ token: string }>();
  const [view, setView] = useState<PortalView>('offer');
  const [doneOutcome, setDoneOutcome] = useState<DoneOutcome>('accepted');
  const [acceptedPdfUrl, setAcceptedPdfUrl] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const responseRef = useRef<HTMLDivElement>(null);

  const {
    register: registerReject,
    watch: watchReject,
    setValue: setRejectValue,
    handleSubmit: handleRejectFormSubmit,
  } = useForm<PortalRejectFormData>({
    resolver: zodResolver(portalRejectSchema),
    defaultValues: { reason: '', comment: '' },
  });
  // eslint-disable-next-line react-hooks/incompatible-library
  const rejectReason = watchReject('reason');

  const {
    register: registerNegotiate,
    watch: watchNegotiate,
    handleSubmit: handleNegotiateFormSubmit,
  } = useForm<PortalNegotiateFormData>({
    resolver: zodResolver(portalNegotiateSchema),
    defaultValues: { expected_salary: '', comments: '' },
  });
  const negotiateComment = watchNegotiate('comments');

  const openView = (next: PortalView) => {
    setActionError(null);
    setView(next);
    // On phones the form opens below the letter; bring it into view.
    requestAnimationFrame(() =>
      responseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };

  const handleDownloadPolicy = (policy: OfferPortalPolicy) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const safeTitle = escapeHtml(policy.title || 'Policy');
    const safeContent = sanitizePolicyHtml(policy.content || 'No content available.');

    printWindow.document.write(`
      <html>
        <head>
          <title>${safeTitle}</title>
          <style>
            body { font-family: system-ui, sans-serif; line-height: 1.6; padding: 40px; max-width: 800px; margin: 0 auto; }
            h1 { border-bottom: 1px solid currentColor; padding-bottom: 10px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h1>${safeTitle}</h1>
          <div>${safeContent}</div>
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => window.close(), 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const {
    data: response,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['portal-offer', token],
    queryFn: () => getPortalOffer(token!),
    enabled: !!token,
    retry: false,
  });

  const getMutationError = (err: unknown, fallback: string) =>
    (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (err as { data?: { message?: string } })?.data?.message ||
    fallback;

  const { mutate: doAccept, isPending: isAccepting } = useMutation({
    mutationFn: () => acceptOffer(token!),
    onMutate: () => setActionError(null),
    onSuccess: (res) => {
      setAcceptedPdfUrl(res.data?.accepted_pdf_url ?? null);
      setDoneOutcome('accepted');
      setView('done');
    },
    onError: (err) =>
      setActionError(
        getMutationError(err, 'We couldn’t record your acceptance. Please try again.'),
      ),
  });

  const { mutate: doReject, isPending: isRejecting } = useMutation({
    mutationFn: ({ reason, comment }: { reason: string; comment?: string }) =>
      rejectOffer(token!, reason, comment),
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setDoneOutcome('rejected');
      setView('done');
    },
    onError: (err) =>
      setActionError(getMutationError(err, 'We couldn’t record your answer. Please try again.')),
  });

  const { mutate: doNegotiate, isPending: isNegotiating } = useMutation({
    mutationFn: (payload: { expected_salary?: number; comments: string }) =>
      requestOfferChanges(token!, payload),
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setDoneOutcome('negotiated');
      setView('done');
    },
    onError: (err) =>
      setActionError(getMutationError(err, 'We couldn’t send your request. Please try again.')),
  });

  const handleRejectSubmit = handleRejectFormSubmit(
    (data) => doReject({ reason: data.reason, comment: data.comment?.trim() || undefined }),
    (errs) =>
      setActionError(errs.reason?.message || errs.comment?.message || 'Please choose a reason'),
  );

  const handleNegotiateSubmit = handleNegotiateFormSubmit(
    (data) => {
      doNegotiate({
        expected_salary: data.expected_salary ? parseFloat(data.expected_salary) : undefined,
        comments: data.comments,
      });
    },
    (errs) => {
      setActionError(
        errs.expected_salary?.message ||
          errs.comments?.message ||
          'Please check your change request inputs',
      );
    },
  );

  if (isLoading) {
    return (
      <div className={styles.shell}>
        <div className={styles.centerScreen}>
          <Loader2 size={28} className={styles.spinner} />
          <p>Loading your offer…</p>
        </div>
      </div>
    );
  }

  if (error || !response?.data) {
    const problem = error ? classifyError(error) : 'not_found';
    const Icon =
      problem === 'expired'
        ? Clock
        : problem === 'withdrawn'
          ? Ban
          : problem === 'network'
            ? XCircle
            : Link2Off;
    return (
      <div className={styles.shell}>
        <div className={styles.centerScreen}>
          <div className={styles.errorCard} role="alert">
            <Icon size={40} className={styles.errorIcon} />
            <h2>{LINK_PROBLEMS[problem].title}</h2>
            <p>{LINK_PROBLEMS[problem].body}</p>
            {problem === 'network' && (
              <button
                type="button"
                className={`${styles.btn} ${styles.btnGhost}`}
                onClick={() => refetch()}
              >
                <RotateCw size={16} /> Try again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const { offer, version, candidate, policies, settings, organization } =
    response.data as OfferPortalData;
  const orgName = organization?.name?.trim() || null;
  const orgLogoUrl = resolveAssetUrl(organization?.logo_url);
  const candidateName = `${candidate.first_name} ${candidate.last_name}`;
  const allowDownload = settings?.allow_download !== false;
  const enableRequestChanges = settings?.enable_request_changes !== false;

  // Viewing the letter is always allowed; "allow download" only controls the download button.
  const letterViewUrl = resolveAssetUrl(version.pdf_url);
  const signedLetterUrl = resolveAssetUrl(acceptedPdfUrl ?? version.accepted_pdf_url);

  const isPastExpiry =
    !!offer.expires_at &&
    new Date(offer.expires_at).getTime() < Date.now() &&
    offer.offer_status !== 'ACCEPTED' &&
    offer.offer_status !== 'SYNCED';
  const isClosed =
    isPastExpiry ||
    ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'SYNCED'].includes(offer.offer_status);
  const closedMessage = isPastExpiry
    ? CLOSED_MESSAGES.EXPIRED
    : CLOSED_MESSAGES[offer.offer_status];
  const isAccepted = offer.offer_status === 'ACCEPTED' || offer.offer_status === 'SYNCED';

  const ctc = offer.ctc_annual ? formatINR(offer.ctc_annual) : null;
  const joining = offer.joining_date ? formatDate(offer.joining_date) : null;

  const DONE_CONTENT: Record<
    DoneOutcome,
    { icon: React.ReactNode; iconClass: string; message: string }
  > = {
    accepted: {
      icon: <CheckCircle size={52} />,
      iconClass: styles.doneIconAccept,
      message: 'You’ve accepted the offer. We’ll be in touch about next steps.',
    },
    rejected: {
      icon: <XCircle size={52} />,
      iconClass: styles.doneIconReject,
      message: 'Thank you for letting us know. We wish you all the best.',
    },
    negotiated: {
      icon: <MessageSquare size={52} />,
      iconClass: styles.doneIconNegotiate,
      message: 'Your request has been sent. You’ll hear back soon.',
    },
  };

  const showActions = !isClosed && view !== 'done';

  return (
    <div
      className={`${styles.pageWrapper} ${showActions && view === 'offer' ? styles.withActionBar : ''}`}
    >
      <div className={styles.documentContainer}>
        <header className={styles.letterhead}>
          <div className={styles.letterheadMain}>
            {orgLogoUrl ? (
              <img src={orgLogoUrl} alt={orgName ?? 'Company logo'} className={styles.orgLogo} />
            ) : orgName ? (
              <span className={styles.brandMark} aria-hidden>
                {orgName.charAt(0).toUpperCase()}
              </span>
            ) : null}
            <div>
              <div className={styles.brand}>
                {orgName ? `Your offer from ${orgName}` : 'Your offer'}
              </div>
              {offer.position && <div className={styles.letterheadSub}>{offer.position}</div>}
            </div>
          </div>
          {offer.offer_number && (
            <span className={styles.offerNumberChip}>{offer.offer_number}</span>
          )}
        </header>

        {showActions && offer.expires_at && (
          <div className={styles.respondBy}>
            <Clock size={16} aria-hidden />
            <span>
              Please respond by <strong>{formatDate(offer.expires_at)}</strong>
            </span>
          </div>
        )}

        <main className={styles.documentBody}>
          {isClosed && view !== 'done' && closedMessage && (
            <div className={styles.closedNotice}>
              {closedMessage}
              {isAccepted && allowDownload && signedLetterUrl && (
                <div className={styles.closedActions}>
                  <a
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    href={withDownloadFlag(signedLetterUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download size={16} /> Download signed offer letter
                  </a>
                </div>
              )}
              {isAccepted && (
                <OnboardingDocumentUpload
                  token={token!}
                  requiredDocuments={settings?.required_onboarding_documents || []}
                  uploadedDocuments={candidate?.onboarding_documents || []}
                  refetchPortal={refetch}
                />
              )}
            </div>
          )}

          <div className={styles.greeting}>
            Dear <strong>{candidateName}</strong>,
          </div>

          {/* ── Key terms ─────────────────────────────────────── */}
          <div className={styles.keyFacts}>
            {ctc && (
              <div className={styles.keyFact}>
                <span className={styles.detailLabel}>Annual CTC</span>
                <span className={styles.keyFactValue}>{ctc}</span>
                {offer.monthly_take_home ? (
                  <span className={styles.keyFactHint}>
                    ≈ {formatINR(Math.round(offer.monthly_take_home))} a month take-home
                  </span>
                ) : null}
              </div>
            )}
            {joining && (
              <div className={styles.keyFact}>
                <span className={styles.detailLabel}>Joining date</span>
                <span className={styles.keyFactValue}>{joining}</span>
              </div>
            )}
          </div>

          {/* ── The letter itself ─────────────────────────────── */}
          {letterViewUrl ? (
            <section className={styles.letterSection} aria-label="Offer letter">
              <div className={styles.letterFrameWrap}>
                <iframe src={letterViewUrl} title="Offer letter" className={styles.letterFrame} />
              </div>
              <div className={styles.letterLinks}>
                <a
                  className={`${styles.btn} ${styles.btnGhost}`}
                  href={letterViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={16} /> Open letter
                </a>
                {allowDownload && (
                  <a
                    className={`${styles.btn} ${styles.btnGhost}`}
                    href={withDownloadFlag(letterViewUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download size={16} /> Download
                  </a>
                )}
              </div>
            </section>
          ) : (
            <p className={styles.intro}>
              We are pleased to offer you the position of{' '}
              <strong>{offer.position ?? 'the role'}</strong>.
            </p>
          )}

          <div className={styles.detailsList}>
            <DetailRow label="Position" value={offer.position} />
            <DetailRow
              label="Employment type"
              value={offer.employment_type ? EMPLOYMENT_LABELS[offer.employment_type] : null}
            />
            <DetailRow
              label="Work mode"
              value={offer.work_mode ? WORK_MODE_LABELS[offer.work_mode] : null}
            />
            <DetailRow label="Location" value={offer.work_location} />
            <DetailRow
              label="Probation"
              value={offer.probation_days ? `${offer.probation_days} days` : null}
            />
            <DetailRow
              label="Notice period"
              value={offer.notice_period_days ? `${offer.notice_period_days} days` : null}
            />
          </div>

          {offer.salary_components.length > 0 && (
            <details className={styles.salaryDetails}>
              <summary>Salary breakdown</summary>
              <table className={styles.salaryTable}>
                <thead>
                  <tr>
                    <th>Component</th>
                    <th className={styles.right}>Monthly</th>
                    <th className={styles.right}>Annual</th>
                  </tr>
                </thead>
                <tbody>
                  {offer.salary_components.map((c, i) => (
                    <tr key={i}>
                      <td>{c.name}</td>
                      <td className={styles.right}>{formatINR(Math.round(c.amount / 12))}</td>
                      <td className={styles.right}>{formatINR(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}

          {policies.length > 0 && (
            <div className={styles.attachmentsSection}>
              <h4 className={styles.sectionTitle}>Policies</h4>
              <div className={styles.attachmentGrid}>
                {policies.map((policy) => (
                  <button
                    type="button"
                    key={policy.id}
                    className={styles.attachmentCard}
                    onClick={() => handleDownloadPolicy(policy)}
                    title={`Open ${policy.title}`}
                  >
                    <span className={styles.attachmentPreview}>
                      <FileText size={20} className={styles.pdfIcon} />
                    </span>
                    <span className={styles.attachmentInfo}>
                      <span className={styles.attachmentName}>{policy.title}</span>
                      <Download size={14} className={styles.downloadIcon} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={responseRef}>
            {view === 'done' && (
              <div className={styles.doneSection}>
                <span className={DONE_CONTENT[doneOutcome].iconClass}>
                  {DONE_CONTENT[doneOutcome].icon}
                </span>
                <p className={styles.doneMessage}>{DONE_CONTENT[doneOutcome].message}</p>
                {doneOutcome === 'accepted' && allowDownload && signedLetterUrl && (
                  <div className={styles.doneActions}>
                    <a
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      href={withDownloadFlag(signedLetterUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download size={16} /> Download signed offer letter
                    </a>
                  </div>
                )}
                {doneOutcome === 'accepted' && (
                  <OnboardingDocumentUpload
                    token={token!}
                    requiredDocuments={settings?.required_onboarding_documents || []}
                    uploadedDocuments={candidate?.onboarding_documents || []}
                    refetchPortal={refetch}
                  />
                )}
              </div>
            )}

            {showActions && (
              <div className={styles.actionArea}>
                {actionError && (
                  <div role="alert" className={styles.actionError}>
                    {actionError}
                  </div>
                )}

                {view === 'offer' && (
                  <div className={styles.actionBar}>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary} ${styles.actionMain}`}
                      onClick={() => openView('accept_confirm')}
                    >
                      <CheckCircle size={16} /> Accept offer
                    </button>
                    {enableRequestChanges && (
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnGhost}`}
                        onClick={() => openView('negotiate_form')}
                      >
                        <MessageSquare size={16} /> Request changes
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnDangerOutline}`}
                      onClick={() => openView('reject_form')}
                    >
                      Decline
                    </button>
                  </div>
                )}

                {view === 'accept_confirm' && (
                  <div className={styles.responseForm}>
                    <h3>Accept this offer?</h3>
                    <p>
                      You’re accepting the offer below. The employer will be told straight away.
                    </p>
                    <div className={styles.confirmFacts}>
                      <DetailRow label="Position" value={offer.position} />
                      <DetailRow label="Annual CTC" value={ctc} />
                      <DetailRow label="Joining date" value={joining} />
                    </div>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnGhost}`}
                        onClick={() => setView('offer')}
                        disabled={isAccepting}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        onClick={() => doAccept()}
                        disabled={isAccepting}
                      >
                        {isAccepting ? 'Accepting…' : 'Yes, accept offer'}
                      </button>
                    </div>
                  </div>
                )}

                {view === 'reject_form' && (
                  <form className={styles.responseForm} onSubmit={handleRejectSubmit}>
                    <h3>Decline this offer</h3>
                    <p>Could you tell us why? It helps us improve.</p>
                    <div className={styles.reasonChips} role="radiogroup" aria-label="Reason">
                      {DECLINE_REASONS.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          role="radio"
                          aria-checked={rejectReason === reason}
                          className={`${styles.reasonChip} ${rejectReason === reason ? styles.reasonChipActive : ''}`}
                          onClick={() => setRejectValue('reason', reason, { shouldValidate: true })}
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                    <label className={styles.fieldLabel} htmlFor="decline-comment">
                      Anything else? (optional)
                    </label>
                    <textarea
                      id="decline-comment"
                      className={styles.textarea}
                      placeholder="Add a note for the employer"
                      {...registerReject('comment')}
                    />
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnGhost}`}
                        onClick={() => setView('offer')}
                        disabled={isRejecting}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className={`${styles.btn} ${styles.btnDanger}`}
                        disabled={!rejectReason || isRejecting}
                      >
                        {isRejecting ? 'Sending…' : 'Decline offer'}
                      </button>
                    </div>
                  </form>
                )}

                {view === 'negotiate_form' && (
                  <form className={styles.responseForm} onSubmit={handleNegotiateSubmit}>
                    <h3>Request changes</h3>
                    <p>Tell us what you’d like to change and we’ll get back to you.</p>
                    <label className={styles.fieldLabel} htmlFor="expected-salary">
                      Expected annual salary (₹, optional)
                    </label>
                    <input
                      id="expected-salary"
                      className={styles.textInput}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      placeholder="e.g. 900000"
                      {...registerNegotiate('expected_salary')}
                    />
                    <label className={styles.fieldLabel} htmlFor="change-comments">
                      What would you like to change? *
                    </label>
                    <textarea
                      id="change-comments"
                      className={styles.textarea}
                      placeholder="e.g. a later joining date, or a different salary"
                      {...registerNegotiate('comments')}
                    />
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnGhost}`}
                        onClick={() => setView('offer')}
                        disabled={isNegotiating}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className={`${styles.btn} ${styles.btnSecondary}`}
                        disabled={!negotiateComment?.trim() || isNegotiating}
                      >
                        {isNegotiating ? 'Sending…' : 'Send request'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
      <footer className={styles.pageFooter}>
        <p>This link is unique to you — please don’t share it.</p>
        <p className={styles.poweredBy}>
          Powered by <strong>Brello</strong>
        </p>
      </footer>
    </div>
  );
};

const DetailRow = ({ label, value }: { label: string; value?: string | null }) =>
  value ? (
    <div className={styles.detailRow}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{value}</span>
    </div>
  ) : null;

export default OfferPortalPage;
