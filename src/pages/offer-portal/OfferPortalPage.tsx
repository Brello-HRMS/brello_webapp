import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { CheckCircle, XCircle, MessageSquare, FileText, Loader2, Download } from 'lucide-react';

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

type PortalNegotiateFormData = z.infer<typeof portalNegotiateSchema>;
type PortalRejectFormData = z.infer<typeof portalRejectSchema>;

import { OnboardingDocumentUpload } from './OnboardingDocumentUpload';
import styles from './OfferPortalPage.module.scss';

import type {
  OfferPortalData,
  OfferPortalPolicy,
} from '../../features/offer-management/types/offerTypes';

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

const buildDownloadUrl = (rawUrl?: string | null): string | null => {
  const resolved = resolveAssetUrl(rawUrl);
  if (!resolved) return null;
  return `${resolved}${resolved.includes('?') ? '&' : '?'}download=1`;
};

type PortalView = 'offer' | 'accept_confirm' | 'reject_form' | 'negotiate_form' | 'done';
type DoneOutcome = 'accepted' | 'rejected' | 'negotiated';

const OfferPortalPage = () => {
  const { token } = useParams<{ token: string }>();
  const [view, setView] = useState<PortalView>('offer');
  const [doneOutcome, setDoneOutcome] = useState<DoneOutcome>('accepted');
  const [acceptedPdfUrl, setAcceptedPdfUrl] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    register: registerReject,
    watch: watchReject,
    handleSubmit: handleRejectFormSubmit,
  } = useForm<PortalRejectFormData>({
    resolver: zodResolver(portalRejectSchema),
    defaultValues: { reason: '' },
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
            body { font-family: system-ui, sans-serif; line-height: 1.6; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; }
            h1 { color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
            @media print {
              body { padding: 0; }
            }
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
    (err as { data?: { message?: string }; message?: string })?.data?.message ||
    (err as { message?: string })?.message ||
    fallback;

  const { mutate: doAccept, isPending: isAccepting } = useMutation({
    mutationFn: () => acceptOffer(token!),
    onMutate: () => setActionError(null),
    onSuccess: (response) => {
      setAcceptedPdfUrl(response.data?.accepted_pdf_url ?? null);
      setDoneOutcome('accepted');
      setView('done');
    },
    onError: (err) =>
      setActionError(getMutationError(err, 'Failed to accept offer. Please try again.')),
  });

  const { mutate: doReject, isPending: isRejecting } = useMutation({
    mutationFn: (reason: string) => rejectOffer(token!, reason),
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setDoneOutcome('rejected');
      setView('done');
    },
    onError: (err) =>
      setActionError(getMutationError(err, 'Failed to decline offer. Please try again.')),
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
      setActionError(getMutationError(err, 'Failed to submit change request. Please try again.')),
  });

  const handleRejectSubmit = handleRejectFormSubmit(
    (data) => {
      doReject(data.reason);
    },
    (errs) => {
      setActionError(errs.reason?.message || 'Please share a reason for declining');
    },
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
          <p>Loading your offer...</p>
        </div>
      </div>
    );
  }

  if (error || !response?.data) {
    return (
      <div className={styles.shell}>
        <div className={styles.centerScreen}>
          <div className={styles.errorCard}>
            <XCircle size={40} className={styles.errorIcon} />
            <h2>Offer Not Found</h2>
            <p>
              This offer link is invalid or has expired. Please contact HR if you think this is a
              mistake.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { offer, version, candidate, policies, settings } = response.data as OfferPortalData;
  const candidateName = `${candidate.first_name} ${candidate.last_name}`;
  const allowDownload = settings?.allow_download !== false;
  const enableRequestChanges = settings?.enable_request_changes !== false;
  const offerPdfDownloadUrl = buildDownloadUrl(version.pdf_url);
  const signedPdfDownloadUrl = buildDownloadUrl(acceptedPdfUrl ?? version.accepted_pdf_url);

  const isClosed = ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED', 'SYNCED'].includes(
    offer.offer_status,
  );

  const DONE_CONTENT: Record<
    DoneOutcome,
    { icon: React.ReactNode; iconClass: string; message: string }
  > = {
    accepted: {
      icon: <CheckCircle size={52} />,
      iconClass: styles.doneIconAccept,
      message: '🎉 You have accepted the offer! We will be in touch with the next steps.',
    },
    rejected: {
      icon: <XCircle size={52} />,
      iconClass: styles.doneIconReject,
      message: 'Thank you for letting us know. We wish you all the best in your future endeavours.',
    },
    negotiated: {
      icon: <MessageSquare size={52} />,
      iconClass: styles.doneIconNegotiate,
      message: 'Your request has been sent to the HR team. They will review and respond shortly.',
    },
  };

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.documentContainer}>
        <header className={styles.letterhead}>
          <div className={styles.brand}>
            <span className={styles.brandMark}>B</span>
            Brello · Offer Management
          </div>
          {offer.offer_number && (
            <span className={styles.offerNumberChip}>{offer.offer_number}</span>
          )}
        </header>

        <main className={styles.documentBody}>
          <div className={styles.greeting}>
            Dear <strong>{candidateName}</strong>,
          </div>
          <p className={styles.intro}>
            We are pleased to extend you an offer for the position of{' '}
            <strong>{offer.position ?? 'the role'}</strong>.
          </p>

          <div className={styles.detailsList}>
            <DetailRow label="Position" value={offer.position} />
            <DetailRow label="Employment Type" value={offer.employment_type?.replace('_', ' ')} />
            <DetailRow
              label="Joining Date"
              value={
                offer.joining_date ? new Date(offer.joining_date).toLocaleDateString() : undefined
              }
            />
            <DetailRow label="Work Mode" value={offer.work_mode} />
            <DetailRow label="Work Location" value={offer.work_location} />
            <DetailRow
              label="Probation / Notice"
              value={
                offer.probation_days || offer.notice_period_days
                  ? `${offer.probation_days ?? 0} days / ${offer.notice_period_days ?? 0} days`
                  : undefined
              }
            />
          </div>

          {offer.ctc_annual && (
            <div className={styles.ctcSection}>
              <div className={styles.ctcHeader}>
                <div>
                  <span className={styles.ctcLabel}>Annual CTC</span>
                  <span className={styles.ctcValue}>
                    ₹{Number(offer.ctc_annual).toLocaleString('en-IN')}
                  </span>
                </div>
                {offer.monthly_take_home && (
                  <div className={styles.ctcSubValue}>
                    ≈ ₹{Number(offer.monthly_take_home).toLocaleString('en-IN')} / mo take-home
                  </div>
                )}
              </div>

              {offer.salary_components.length > 0 && (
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
                        <td className={styles.right}>
                          ₹{Math.round(c.amount / 12).toLocaleString('en-IN')}
                        </td>
                        <td className={styles.right}>₹{c.amount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {(policies.length > 0 || (allowDownload && offerPdfDownloadUrl)) && (
            <div className={styles.attachmentsSection}>
              <h4 className={styles.sectionTitle}>Attached Documents</h4>
              {policies.length > 0 && (
                <div className={styles.attachmentGrid}>
                  {policies.map((policy) => (
                    <div
                      key={policy.id}
                      className={styles.attachmentCard}
                      onClick={() => handleDownloadPolicy(policy)}
                      title={`Download ${policy.title} as PDF`}
                    >
                      <div className={styles.attachmentPreview}>
                        <FileText size={20} className={styles.pdfIcon} />
                      </div>
                      <div className={styles.attachmentInfo}>
                        <span className={styles.attachmentName}>{policy.title}</span>
                        <Download size={14} className={styles.downloadIcon} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {allowDownload && offerPdfDownloadUrl && (
                <a
                  className={styles.pdfLink}
                  href={offerPdfDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText size={14} /> View Official Offer Letter (PDF)
                </a>
              )}
            </div>
          )}

          {view === 'done' ? (
            <div className={styles.doneSection}>
              <span className={DONE_CONTENT[doneOutcome].iconClass}>
                {DONE_CONTENT[doneOutcome].icon}
              </span>
              <p className={styles.doneMessage}>{DONE_CONTENT[doneOutcome].message}</p>
              {doneOutcome === 'accepted' && allowDownload && signedPdfDownloadUrl && (
                <div style={{ marginTop: '1.5rem' }}>
                  <a
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    href={signedPdfDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FileText size={16} /> Download Signed Offer Letter (PDF)
                  </a>
                </div>
              )}
              {doneOutcome === 'accepted' && (
                <OnboardingDocumentUpload
                  token={token!}
                  requiredDocuments={response?.data?.settings?.required_onboarding_documents || []}
                  uploadedDocuments={response?.data?.candidate?.onboarding_documents || []}
                  refetchPortal={refetch}
                />
              )}
            </div>
          ) : (
            <>
              {!isClosed && offer.expires_at && (
                <div className={styles.expiryNotice}>
                  Please respond by{' '}
                  <strong>{new Date(offer.expires_at).toLocaleDateString()}</strong>.
                </div>
              )}

              {isClosed && (
                <div className={styles.closedNotice}>
                  This offer is <strong>{offer.offer_status.toLowerCase()}</strong> — no further
                  action is needed.
                  {offer.offer_status === 'ACCEPTED' && allowDownload && signedPdfDownloadUrl && (
                    <div style={{ marginTop: '1rem' }}>
                      <a
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        href={signedPdfDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FileText size={16} /> Download Signed Offer Letter (PDF)
                      </a>
                    </div>
                  )}
                  {offer.offer_status === 'ACCEPTED' && (
                    <OnboardingDocumentUpload
                      token={token!}
                      requiredDocuments={
                        response?.data?.settings?.required_onboarding_documents || []
                      }
                      uploadedDocuments={response?.data?.candidate?.onboarding_documents || []}
                      refetchPortal={refetch}
                    />
                  )}
                </div>
              )}

              {/* Action Area Inline */}
              {!isClosed && (
                <div className={styles.actionArea}>
                  <hr className={styles.divider} />

                  {actionError && (
                    <div
                      role="alert"
                      style={{
                        marginBottom: '0.75rem',
                        padding: '0.625rem 0.875rem',
                        borderRadius: '0.5rem',
                        backgroundColor: '#fef2f2',
                        border: '1px solid #fecaca',
                        color: '#b91c1c',
                        fontSize: '0.875rem',
                      }}
                    >
                      {actionError}
                    </div>
                  )}

                  {view === 'offer' && (
                    <div className={styles.actionButtons}>
                      <button
                        className={`${styles.btn} ${styles.btnPrimary}`}
                        onClick={() => {
                          setActionError(null);
                          setView('accept_confirm');
                        }}
                      >
                        <CheckCircle size={16} /> Accept Offer
                      </button>
                      {enableRequestChanges && (
                        <button
                          className={`${styles.btn} ${styles.btnSecondary}`}
                          onClick={() => {
                            setActionError(null);
                            setView('negotiate_form');
                          }}
                        >
                          <MessageSquare size={16} /> Request Changes
                        </button>
                      )}
                      <button
                        className={`${styles.btn} ${styles.btnDangerOutline}`}
                        onClick={() => {
                          setActionError(null);
                          setView('reject_form');
                        }}
                      >
                        Decline
                      </button>
                    </div>
                  )}

                  {view === 'accept_confirm' && (
                    <div className={styles.responseForm}>
                      <h3>Confirm Acceptance</h3>
                      <p>
                        By confirming, you agree to accept the offer for{' '}
                        <strong>{offer.position}</strong>. The HR team will be notified immediately.
                      </p>
                      <div className={styles.formActions}>
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          onClick={() => setView('offer')}
                          disabled={isAccepting}
                        >
                          Cancel
                        </button>
                        <button
                          className={`${styles.btn} ${styles.btnPrimary}`}
                          onClick={() => doAccept()}
                          disabled={isAccepting}
                        >
                          {isAccepting ? 'Submitting...' : 'Confirm Acceptance'}
                        </button>
                      </div>
                    </div>
                  )}

                  {view === 'reject_form' && (
                    <form className={styles.responseForm} onSubmit={handleRejectSubmit}>
                      <h3>Decline Offer</h3>
                      <p>We're sorry to hear this. Please share your reason so we can improve.</p>
                      <textarea
                        className={styles.textarea}
                        placeholder="e.g. Accepted another offer, compensation mismatch..."
                        {...registerReject('reason')}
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
                          disabled={!rejectReason?.trim() || isRejecting}
                        >
                          {isRejecting ? 'Submitting...' : 'Confirm Decline'}
                        </button>
                      </div>
                    </form>
                  )}

                  {view === 'negotiate_form' && (
                    <form className={styles.responseForm} onSubmit={handleNegotiateSubmit}>
                      <h3>Request Changes</h3>
                      <p>Share your expectations and we'll review your request.</p>
                      <label className={styles.fieldLabel}>Expected Salary (Annual ₹)</label>
                      <input
                        className={styles.textInput}
                        type="number"
                        min={1}
                        placeholder="e.g. 900000"
                        {...registerNegotiate('expected_salary')}
                      />
                      <label className={styles.fieldLabel}>Comments *</label>
                      <textarea
                        className={styles.textarea}
                        placeholder="Please describe your expectations or concerns..."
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
                          {isNegotiating ? 'Submitting...' : 'Send Request'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
      <footer className={styles.pageFooter}>
        Powered by <strong>Brello HRMS</strong> · This link is unique to you.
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
