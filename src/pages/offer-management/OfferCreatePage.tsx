import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileText, Send } from 'lucide-react';

import { Button, ErrorState, PageHeader, WarningModal } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { OfferWizardLayout } from '../../features/offer-management/components/OfferWizardLayout/OfferWizardLayout';
import { OfferFormStep } from '../../features/offer-management/components/wizard/OfferFormStep';
import { OfferReviewStep } from '../../features/offer-management/components/wizard/OfferReviewStep';
import {
  useOffer,
  useCreateOffer,
  useOfferSettings,
  useSendOffer,
  useUpdateOffer,
} from '../../features/offer-management/hooks/useOffers';
import { sendNeedsApproval } from '../../features/offer-management/utils/approvalChain';
import { useOfferCandidate } from '../../features/offer-management/hooks/useOfferCandidates';
import {
  clearOfferDraft,
  loadOfferDraft,
  saveOfferDraft,
} from '../../features/offer-management/utils/offerDraftStorage';
import { useDryRun } from '../../features/payroll/hooks/useEmployeePayroll';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';

import styles from './OfferCreatePage.module.scss';

import type { OfferFormValues } from '../../features/offer-management/validation/offerSchemas';
import type {
  Offer,
  OfferWizardState,
  UpdateOfferParams,
  WorkMode,
} from '../../features/offer-management/types/offerTypes';

const FORM_ID = 'offer-wizard-form';

const emptyState = (candidateId: string): OfferWizardState => ({
  step: 1,
  candidate_id: candidateId,
  details: { employment_type: 'FULL_TIME' },
  compensation: { salary_components: [] },
  policy_ids: [],
});

const stateFromOffer = (offer: Offer): OfferWizardState => ({
  step: 1,
  candidate_id: offer.candidate_id,
  template_id: offer.template_id ?? undefined,
  details: {
    position: offer.position ?? undefined,
    department_id: offer.department_id ?? undefined,
    designation_id: offer.designation_id ?? undefined,
    employment_type: offer.employment_type ?? undefined,
    joining_date: offer.joining_date ?? undefined,
    reporting_manager_id: offer.reporting_manager_id ?? undefined,
    work_mode: offer.work_mode ?? undefined,
    work_location: offer.work_location ?? undefined,
    office_address: offer.office_address ?? undefined,
    probation_days: offer.probation_days ?? undefined,
    notice_period_days: offer.notice_period_days ?? undefined,
  },
  compensation: {
    salary_structure_id: offer.salary_structure_id ?? undefined,
    ctc_annual: offer.ctc_annual ?? undefined,
    monthly_take_home: offer.monthly_take_home ?? undefined,
    salary_components: offer.salary_components ?? [],
  },
  policy_ids: offer.policy_ids ?? [],
  custom_letter_html: offer.custom_letter_html ?? undefined,
});

const toNumber = (value: unknown): number | undefined => {
  if (value === '' || value === null || value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const toFormValues = (s: OfferWizardState): OfferFormValues => ({
  candidate_id: s.candidate_id,
  template_id: s.template_id ?? '',
  position: s.details.position ?? '',
  employment_type: s.details.employment_type ?? 'FULL_TIME',
  joining_date: s.details.joining_date ?? '',
  ctc_annual: s.compensation.ctc_annual,
  salary_structure_id: s.compensation.salary_structure_id ?? '',
  work_mode: s.details.work_mode ?? '',
  work_location: s.details.work_location ?? '',
  probation_days: s.details.probation_days,
  notice_period_days: s.details.notice_period_days,
  policy_ids: s.policy_ids,
});

const applyFormValues = (s: OfferWizardState, v: OfferFormValues): OfferWizardState => {
  const ctc = toNumber(v.ctc_annual);
  const structureId = v.salary_structure_id || undefined;
  // A different CTC or structure invalidates the calculated breakdown.
  const salaryChanged =
    ctc !== s.compensation.ctc_annual || structureId !== s.compensation.salary_structure_id;
  return {
    ...s,
    candidate_id: v.candidate_id || s.candidate_id,
    template_id: v.template_id || undefined,
    details: {
      ...s.details,
      position: v.position?.trim() || undefined,
      employment_type: v.employment_type || undefined,
      joining_date: v.joining_date || undefined,
      work_mode: (v.work_mode || undefined) as WorkMode | undefined,
      work_location: v.work_location?.trim() || undefined,
      probation_days: toNumber(v.probation_days),
      notice_period_days: toNumber(v.notice_period_days),
    },
    compensation: salaryChanged
      ? { salary_structure_id: structureId, ctc_annual: ctc, salary_components: [] }
      : s.compensation,
    policy_ids: v.policy_ids ?? [],
  };
};

const hasDraftContent = (s: OfferWizardState) =>
  !!(s.details.position || s.details.joining_date || s.compensation.ctc_annual);

const OfferCreatePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedCandidateId = searchParams.get('candidate_id') ?? '';
  const { id: editOfferId } = useParams<{ id: string }>();
  const isEditMode = !!editOfferId;

  const [state, setState] = useState<OfferWizardState>(
    () =>
      (!isEditMode && loadOfferDraft(preselectedCandidateId)) || emptyState(preselectedCandidateId),
  );
  // Remounts the form when its values are replaced wholesale (draft restore / start over).
  const [formKey, setFormKey] = useState(0);
  const [hasHydratedEdit, setHasHydratedEdit] = useState(false);
  const [isConfirmingSend, setIsConfirmingSend] = useState(false);
  const [isPreparingReview, setIsPreparingReview] = useState(false);

  const {
    data: editOfferResponse,
    isLoading: isLoadingEditOffer,
    isError: isEditOfferError,
    refetch: refetchEditOffer,
  } = useOffer(editOfferId ?? '');
  const editOffer = editOfferResponse?.data;

  const { data: candidateResponse } = useOfferCandidate(state.candidate_id);
  const candidate = candidateResponse?.data ?? null;
  useBreadcrumbLabel(
    editOfferId,
    isEditMode && candidate ? `Offer · ${candidate.first_name} ${candidate.last_name}` : null,
  );

  const { mutate: createOffer, isPending: isCreating } = useCreateOffer();
  const { mutate: updateOffer, isPending: isUpdating } = useUpdateOffer();
  const { mutate: sendOffer, isPending: isSending } = useSendOffer();
  const { data: offerSettingsRes } = useOfferSettings();
  const needsApproval = sendNeedsApproval(
    editOffer ?? null,
    offerSettingsRes?.data?.approval_chain,
    state.compensation.ctc_annual,
  );
  const sendLabel = needsApproval
    ? 'Send for approval'
    : isEditMode
      ? 'Send new version'
      : 'Send offer';
  const { runDryRun } = useDryRun();
  const isBusy = isCreating || isUpdating || isSending;

  // Hydrate from the existing offer once, when editing.
  if (isEditMode && editOffer && !hasHydratedEdit) {
    setHasHydratedEdit(true);
    setState(stateFromOffer(editOffer));
  }

  // Keep an unsent draft on this device, per candidate.
  useEffect(() => {
    if (!isEditMode && state.candidate_id && hasDraftContent(state)) saveOfferDraft(state);
  }, [state, isEditMode]);

  const startOver = useCallback((candidateId: string) => {
    clearOfferDraft(candidateId);
    setState(emptyState(candidateId));
    setFormKey((k) => k + 1);
  }, []);

  const announceRestoredDraft = useCallback(
    (candidateId: string) =>
      showToast('Restored your unsent draft for this candidate', 'info', {
        label: 'Start over',
        onClick: () => startOver(candidateId),
      }),
    [startOver],
  );

  // Tell the user when a draft was restored on page load.
  const announcedRef = useRef(false);
  useEffect(() => {
    if (announcedRef.current) return;
    announcedRef.current = true;
    if (!isEditMode && preselectedCandidateId && hasDraftContent(state)) {
      announceRestoredDraft(preselectedCandidateId);
    }
  }, [isEditMode, preselectedCandidateId, state, announceRestoredDraft]);

  const handleCandidateChange = useCallback(
    (candidateId: string) => {
      const draft = loadOfferDraft(candidateId);
      if (draft && hasDraftContent(draft)) {
        setState(draft);
        setFormKey((k) => k + 1);
        announceRestoredDraft(candidateId);
      } else {
        setState((s) => ({ ...s, candidate_id: candidateId }));
      }
    },
    [announceRestoredDraft],
  );

  const handleValuesChange = useCallback((values: OfferFormValues) => {
    setState((s) => applyFormValues(s, values));
  }, []);

  /** Moves to review, calculating the salary breakdown if it isn't there yet. */
  const handleContinue = useCallback(
    async (values: OfferFormValues) => {
      let next = applyFormValues(state, values);
      const { salary_structure_id, ctc_annual, salary_components } = next.compensation;
      if (salary_structure_id && ctc_annual && !salary_components?.length) {
        setIsPreparingReview(true);
        try {
          const result = await runDryRun({ template_id: salary_structure_id, ctc: ctc_annual });
          next = {
            ...next,
            compensation: {
              ...next.compensation,
              monthly_take_home: result.net / 12,
              // Earnings make up the CTC; deductions aren't part of the offered package.
              salary_components: result.earnings.map((e) => ({
                name: e.name,
                amount: e.calculated_value,
                type: 'fixed' as const,
              })),
            },
          };
        } catch {
          // useDryRun already shows a toast; the offer can still go out without a breakdown.
        } finally {
          setIsPreparingReview(false);
        }
      }
      setState({ ...next, step: 2 });
      window.scrollTo({ top: 0 });
    },
    [state, runDryRun],
  );

  // UpdateOfferDto (backend) has no candidate_id field — the global ValidationPipe
  // (forbidNonWhitelisted: true) rejects the whole request if it's present.
  const buildUpdatePayload = useCallback(
    (): UpdateOfferParams => ({
      template_id: state.template_id,
      details: state.details,
      compensation: state.compensation,
      policy_ids: state.policy_ids,
      custom_letter_html: state.custom_letter_html,
    }),
    [state],
  );

  const finish = useCallback(
    (offerId: string) => {
      clearOfferDraft(state.candidate_id);
      navigate(`/offer-management/offers/${offerId}`);
    },
    [navigate, state.candidate_id],
  );

  /** Creates or updates the offer, then runs `then` with its id. */
  const persist = useCallback(
    (then: (offerId: string) => void) => {
      if (editOfferId) {
        updateOffer(
          { id: editOfferId, params: buildUpdatePayload() },
          { onSuccess: () => then(editOfferId) },
        );
        return;
      }
      createOffer(
        {
          candidate_id: state.candidate_id,
          template_id: state.template_id,
          details: state.details,
          compensation: state.compensation,
          policy_ids: state.policy_ids,
          custom_letter_html: state.custom_letter_html,
        },
        { onSuccess: (res) => then(res.data.id) },
      );
    },
    [editOfferId, state, createOffer, updateOffer, buildUpdatePayload],
  );

  const handleSaveDraft = useCallback(() => {
    if (!state.candidate_id) {
      showToast('Choose a candidate before saving', 'error');
      return;
    }
    persist((offerId) => {
      if (editOfferId) showToast('Changes saved', 'success');
      finish(offerId);
    });
  }, [state.candidate_id, persist, finish, editOfferId]);

  const handleConfirmSend = useCallback(() => {
    persist((offerId) =>
      sendOffer(
        { id: offerId },
        {
          onSuccess: () => {
            setIsConfirmingSend(false);
            finish(offerId);
          },
          onError: () => setIsConfirmingSend(false),
        },
      ),
    );
  }, [persist, sendOffer, finish]);

  if (isEditMode && isLoadingEditOffer) {
    return (
      <div className={styles.loading}>
        <Loader size="md" />
      </div>
    );
  }
  if (isEditMode && (isEditOfferError || !editOffer)) {
    return <ErrorState title="Couldn't load this offer" onRetry={() => refetchEditOffer()} />;
  }

  const step = state.step === 2 ? 2 : 1;
  const candidateName = candidate
    ? `${candidate.first_name} ${candidate.last_name}`
    : 'the candidate';
  const ctcLabel = state.compensation.ctc_annual
    ? `₹${Math.round(state.compensation.ctc_annual).toLocaleString('en-IN')} a year`
    : null;
  const joiningLabel = state.details.joining_date
    ? new Date(state.details.joining_date).toLocaleDateString()
    : null;

  return (
    <div className={styles.page}>
      <PageHeader
        title={isEditMode ? 'Edit offer' : 'Create offer'}
        subtitle={
          isEditMode
            ? 'Change the offer, then send the candidate a new version.'
            : 'Fill in the essentials, check the letter, and send.'
        }
      />

      <OfferWizardLayout
        currentStep={step}
        title={step === 1 ? 'Offer' : 'Review & send'}
        wide={step === 2}
      >
        {step === 1 && (!isEditMode || hasHydratedEdit) && (
          <OfferFormStep
            key={formKey}
            formId={FORM_ID}
            defaultValues={toFormValues(state)}
            candidateLocked={isEditMode}
            onValuesChange={handleValuesChange}
            onCandidateChange={handleCandidateChange}
            onSubmit={handleContinue}
          />
        )}
        {step === 2 && (
          <OfferReviewStep
            wizardState={state}
            candidate={candidate}
            onEditDetails={() => setState((s) => ({ ...s, step: 1 }))}
            onHtmlChange={(html) => setState((s) => ({ ...s, custom_letter_html: html }))}
          />
        )}
      </OfferWizardLayout>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerStart}>
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              disabled={isBusy || isPreparingReview || !state.candidate_id}
            >
              <FileText size={15} />
              {isCreating || isUpdating ? 'Saving…' : 'Save draft'}
            </Button>
            {!isEditMode && state.candidate_id && (
              <span className={styles.footerHint}>Unsent changes are kept on this device.</span>
            )}
          </div>
          <div className={styles.footerEnd}>
            {step === 1 ? (
              <Button
                type="submit"
                form={FORM_ID}
                variant="primary"
                disabled={isBusy}
                isLoading={isPreparingReview}
              >
                Continue to review <ArrowRight size={15} />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setState((s) => ({ ...s, step: 1 }))}
                  disabled={isBusy}
                >
                  <ArrowLeft size={15} /> Back
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setIsConfirmingSend(true)}
                  disabled={isBusy}
                >
                  <Send size={15} /> {sendLabel}
                </Button>
              </>
            )}
          </div>
        </div>
      </footer>

      <WarningModal
        isOpen={isConfirmingSend}
        onClose={() => setIsConfirmingSend(false)}
        title={
          needsApproval
            ? 'Send this offer for approval?'
            : isEditMode
              ? 'Send the new version?'
              : 'Send this offer?'
        }
        description={
          needsApproval ? (
            <>
              Your organisation needs this offer approved first. It goes to the approvers in order;
              once everyone approves, you can send it to {candidateName || 'the candidate'}.
            </>
          ) : (
            <>
              {candidateName}
              {candidate?.email ? ` (${candidate.email})` : ''} will get an email with a link to
              view and respond to the offer
              {state.details.position ? ` for ${state.details.position}` : ''}
              {ctcLabel ? ` at ${ctcLabel}` : ''}
              {joiningLabel ? `, joining ${joiningLabel}` : ''}.
            </>
          )
        }
        actionLabel={isSending ? 'Sending…' : sendLabel}
        actionVariant="primary"
        onAction={handleConfirmSend}
        isActionLoading={isBusy}
      />
    </div>
  );
};

export default OfferCreatePage;
