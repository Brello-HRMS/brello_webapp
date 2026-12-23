import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, Plus, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button, Checkbox } from '../../../../components/common';
import { Select } from '../../../../components/common/Select/Select';
import { Input } from '../../../../components/ui/Input/Input';
import { DatePicker } from '../../../../components/ui/DatePicker/DatePicker';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useSalaryTemplates } from '../../../payroll/hooks/usePayrollConfig';
import { useGroupedPolicies } from '../../../policies/hooks/useGroupedPolicies';
import { useOfferCandidates } from '../../hooks/useOfferCandidates';
import { useOfferLetterTemplates } from '../../hooks/useOfferLetterTemplates';
import { useOfferSettings } from '../../hooks/useOffers';
import { offerFormSchema, type OfferFormValues } from '../../validation/offerSchemas';
import { AddCandidateModal } from '../AddCandidateModal/AddCandidateModal';

import styles from './OfferWizard.module.scss';

import type { EmploymentType, WorkMode } from '../../types/offerTypes';

const EMPLOYMENT_TYPES: { label: string; value: EmploymentType }[] = [
  { label: 'Full time', value: 'FULL_TIME' },
  { label: 'Part time', value: 'PART_TIME' },
  { label: 'Contract', value: 'CONTRACT' },
  { label: 'Internship', value: 'INTERNSHIP' },
  { label: 'Consultant', value: 'CONSULTANT' },
];

const WORK_MODES: { label: string; value: WorkMode }[] = [
  { label: 'Onsite', value: 'ONSITE' },
  { label: 'Remote', value: 'REMOTE' },
  { label: 'Hybrid', value: 'HYBRID' },
];

/** Fields that live under "More options" — used to auto-expand it on a validation error. */
const MORE_OPTION_FIELDS: (keyof OfferFormValues)[] = [
  'template_id',
  'salary_structure_id',
  'work_mode',
  'work_location',
  'probation_days',
  'notice_period_days',
];

interface Props {
  formId: string;
  defaultValues: OfferFormValues;
  /** Edit mode: the candidate of an existing offer can't be changed. */
  candidateLocked: boolean;
  onValuesChange: (values: OfferFormValues) => void;
  onCandidateChange: (candidateId: string) => void;
  onSubmit: (values: OfferFormValues) => void;
}

export const OfferFormStep = ({
  formId,
  defaultValues,
  candidateLocked,
  onValuesChange,
  onCandidateChange,
  onSubmit,
}: Props) => {
  const [showMore, setShowMore] = useState(false);
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);

  const { data: candidatesRes, isLoading: isLoadingCandidates } = useOfferCandidates();
  const candidates = useMemo(() => candidatesRes?.data ?? [], [candidatesRes]);
  const { templates: letterTemplates, isLoading: isLoadingLetterTemplates } =
    useOfferLetterTemplates();
  const { data: settingsRes } = useOfferSettings();
  const { templates: salaryTemplates, isLoading: isLoadingSalaryTemplates } = useSalaryTemplates();
  const { data: policyGroups } = useGroupedPolicies();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<OfferFormValues>({
    resolver: zodResolver(offerFormSchema) as never,
    defaultValues,
  });

  const values = useWatch({ control }) as OfferFormValues;
  const valuesKey = JSON.stringify(values);
  useEffect(() => {
    onValuesChange(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valuesKey]);

  const candidateId = values.candidate_id ?? '';
  const selectedCandidate = candidates.find((c) => c.id === candidateId);

  // ── Pre-fill ───────────────────────────────────────────────────────────────
  // Position from the candidate's "applied for", only when the field is empty.
  useEffect(() => {
    if (selectedCandidate?.applied_for && !getValues('position')) {
      setValue('position', selectedCandidate.applied_for);
    }
  }, [selectedCandidate, getValues, setValue]);

  // Letter template: the org default, or the only offer template there is.
  useEffect(() => {
    if (getValues('template_id') || letterTemplates.length === 0) return;
    const defaultId = settingsRes?.data?.default_template_id;
    const pick =
      letterTemplates.find((t) => t.id === defaultId) ??
      (letterTemplates.length === 1 ? letterTemplates[0] : undefined);
    if (pick) setValue('template_id', pick.id);
  }, [letterTemplates, settingsRes, getValues, setValue]);

  // Salary structure: auto-select when there is only one, so the breakdown is always calculated.
  useEffect(() => {
    if (!getValues('salary_structure_id') && salaryTemplates.length === 1) {
      setValue('salary_structure_id', salaryTemplates[0].id);
    }
  }, [salaryTemplates, getValues, setValue]);

  // Probation / notice: the organisation defaults from Offer settings, only when empty.
  const prefilledTermsRef = useRef(false);
  const [termsFromDefaults, setTermsFromDefaults] = useState(false);
  useEffect(() => {
    const settings = settingsRes?.data;
    if (prefilledTermsRef.current || !settings) return;
    prefilledTermsRef.current = true;
    const isEmpty = (v: unknown) => v == null || (typeof v === 'number' && Number.isNaN(v));
    let applied = false;
    if (settings.default_probation_days != null && isEmpty(getValues('probation_days'))) {
      setValue('probation_days', settings.default_probation_days);
      applied = true;
    }
    if (settings.default_notice_period_days != null && isEmpty(getValues('notice_period_days'))) {
      setValue('notice_period_days', settings.default_notice_period_days);
      applied = true;
    }
    setTermsFromDefaults(applied);
  }, [settingsRes, getValues, setValue]);

  const policies = useMemo(
    () =>
      (policyGroups ?? []).flatMap((group) =>
        group.policies.map((policy) => ({ id: policy.id, name: policy.title })),
      ),
    [policyGroups],
  );

  const candidateOptions = candidates.map((c) => ({
    label: `${c.first_name} ${c.last_name}`,
    value: c.id,
    description: c.email,
  }));

  const onInvalid = (formErrors: Partial<Record<keyof OfferFormValues, unknown>>) => {
    if (MORE_OPTION_FIELDS.some((field) => formErrors[field])) setShowMore(true);
  };

  const selectedTemplate = letterTemplates.find((t) => t.id === values.template_id);
  const selectedSalaryTemplate = salaryTemplates.find((t) => t.id === values.salary_structure_id);
  const moreSummary = [
    selectedTemplate ? `Letter: ${selectedTemplate.name}` : null,
    selectedSalaryTemplate ? `Salary structure: ${selectedSalaryTemplate.name}` : null,
    values.policy_ids?.length ? `${values.policy_ids.length} policies` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(onSubmit, onInvalid)}
      className={styles.form}
      noValidate
    >
      {/* ── Candidate ─────────────────────────────────────────────── */}
      <section className={styles.section}>
        {candidateLocked && !selectedCandidate ? (
          <span className={styles.muted}>Loading candidate…</span>
        ) : candidateLocked && selectedCandidate ? (
          <div className={styles.candidateChip}>
            <span className={styles.avatar} aria-hidden>
              {selectedCandidate.first_name[0]}
              {selectedCandidate.last_name[0]}
            </span>
            <span>
              <span className={styles.candidateName}>
                {selectedCandidate.first_name} {selectedCandidate.last_name}
              </span>
              <span className={styles.muted}>{selectedCandidate.email}</span>
            </span>
          </div>
        ) : !isLoadingCandidates && candidates.length === 0 ? (
          <div className={styles.emptyCandidates}>
            <p>Add the candidate you want to make an offer to.</p>
            <Button type="button" variant="primary" onClick={() => setIsAddCandidateOpen(true)}>
              <UserPlus size={16} /> Add candidate
            </Button>
          </div>
        ) : (
          <div className={styles.candidateRow}>
            <Controller
              name="candidate_id"
              control={control}
              render={({ field }) => (
                <Select
                  label="Candidate"
                  required
                  placeholder={isLoadingCandidates ? 'Loading…' : 'Search candidates'}
                  options={candidateOptions}
                  value={field.value ?? ''}
                  onChange={(val) => {
                    field.onChange(String(val));
                    onCandidateChange(String(val));
                  }}
                  error={errors.candidate_id?.message}
                />
              )}
            />
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => setIsAddCandidateOpen(true)}
            >
              <Plus size={14} /> New candidate
            </button>
          </div>
        )}
      </section>

      {/* ── The essentials ───────────────────────────────────────── */}
      <section className={styles.section}>
        <div className={styles.grid2}>
          <Input
            label="Position"
            required
            placeholder="Software engineer"
            error={errors.position?.message}
            {...register('position')}
          />
          <Controller
            name="employment_type"
            control={control}
            render={({ field }) => (
              <Select
                label="Employment type"
                required
                options={EMPLOYMENT_TYPES}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.employment_type?.message}
              />
            )}
          />
          <Controller
            name="joining_date"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Joining date"
                required
                value={field.value}
                onChange={field.onChange}
                error={errors.joining_date?.message}
              />
            )}
          />
          <Input
            label="Annual CTC (₹)"
            required
            type="number"
            min={1}
            step={1000}
            inputMode="numeric"
            placeholder="800000"
            error={errors.ctc_annual?.message}
            {...register('ctc_annual', { valueAsNumber: true })}
          />
        </div>
      </section>

      {/* ── More options ─────────────────────────────────────────── */}
      <section className={styles.moreSection}>
        <button
          type="button"
          className={styles.moreToggle}
          aria-expanded={showMore}
          onClick={() => setShowMore((v) => !v)}
        >
          <ChevronDown size={16} className={showMore ? styles.chevronOpen : styles.chevron} />
          <span>More options</span>
          {!showMore && moreSummary && <span className={styles.moreSummary}>{moreSummary}</span>}
        </button>

        {showMore && (
          <div className={styles.moreBody}>
            <div className={styles.grid2}>
              <div>
                <Controller
                  name="template_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Offer letter template"
                      required
                      placeholder={isLoadingLetterTemplates ? 'Loading…' : 'Choose a template'}
                      options={letterTemplates.map((t) => ({ label: t.name, value: t.id }))}
                      value={field.value ?? ''}
                      onChange={(val) => field.onChange(String(val))}
                      error={errors.template_id?.message}
                    />
                  )}
                />
                {!isLoadingLetterTemplates && letterTemplates.length === 0 && (
                  <p className={styles.fieldHint}>
                    No published templates yet.{' '}
                    <Link to="/letter-management/templates/new">Create a template</Link>
                  </p>
                )}
              </div>
              <div>
                <Controller
                  name="salary_structure_id"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Salary structure"
                      placeholder={isLoadingSalaryTemplates ? 'Loading…' : 'Choose a structure'}
                      options={salaryTemplates.map((t) => ({ label: t.name, value: t.id }))}
                      value={field.value ?? ''}
                      onChange={(val) => field.onChange(String(val))}
                    />
                  )}
                />
                <p className={styles.fieldHint}>Used to calculate the salary breakdown.</p>
              </div>
              <Controller
                name="work_mode"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Work mode"
                    placeholder="Choose…"
                    options={WORK_MODES}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
              <Input
                label="Work location"
                placeholder="Bengaluru, Karnataka"
                error={errors.work_location?.message}
                {...register('work_location')}
              />
              <Input
                label="Probation (days)"
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="90"
                error={errors.probation_days?.message}
                {...register('probation_days', { valueAsNumber: true })}
              />
              <Input
                label="Notice period (days)"
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="30"
                error={errors.notice_period_days?.message}
                {...register('notice_period_days', { valueAsNumber: true })}
              />
            </div>
            {termsFromDefaults && (
              <p className={styles.fieldHint}>
                Probation and notice use your organisation’s defaults from Offer settings.
              </p>
            )}

            {policies.length > 0 && (
              <fieldset className={styles.policies}>
                <legend className={styles.policiesLegend}>Policies to attach</legend>
                <Controller
                  name="policy_ids"
                  control={control}
                  render={({ field }) => (
                    <div className={styles.policyList}>
                      {policies.map((policy) => {
                        const checked = (field.value ?? []).includes(policy.id);
                        return (
                          <Checkbox
                            key={policy.id}
                            label={policy.name}
                            checked={checked}
                            onChange={() =>
                              field.onChange(
                                checked
                                  ? (field.value ?? []).filter((id) => id !== policy.id)
                                  : [...(field.value ?? []), policy.id],
                              )
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                />
              </fieldset>
            )}
          </div>
        )}
      </section>

      <AddCandidateModal
        isOpen={isAddCandidateOpen}
        onClose={() => setIsAddCandidateOpen(false)}
        onCreated={(candidate) => {
          showToast(`${candidate.first_name} ${candidate.last_name} added`, 'success');
          setValue('candidate_id', candidate.id, { shouldValidate: true });
          onCandidateChange(candidate.id);
        }}
      />
    </form>
  );
};
