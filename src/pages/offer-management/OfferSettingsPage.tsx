import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  useForm,
  useFieldArray,
  Controller,
  type Control,
  type FieldErrors,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, PlusCircle, Trash2 } from 'lucide-react';

import { Button, ErrorState, PageHeader, Select, ToggleButton } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import {
  useOfferSettings,
  useUpdateOfferSettings,
} from '../../features/offer-management/hooks/useOffers';
import { useOfferLetterTemplates } from '../../features/offer-management/hooks/useOfferLetterTemplates';
import { offerSettingsSchema } from '../../features/offer-management/validation/offerSchemas';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { useRoles } from '../../hooks/useRoles';

import styles from './OfferSettingsPage.module.scss';

import type { UpdateOfferSettingsParams } from '../../features/offer-management/types/offerTypes';

const OfferSettingsPage = () => {
  const { data: response, isLoading, isError, refetch } = useOfferSettings();
  const { templates: letterTemplates } = useOfferLetterTemplates();
  const settings = response?.data;
  const { mutate: updateSettings, isPending } = useUpdateOfferSettings();

  const {
    register,
    handleSubmit,
    reset,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<UpdateOfferSettingsParams>({
    resolver: zodResolver(offerSettingsSchema) as never,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'required_onboarding_documents',
  });

  const {
    fields: chainFields,
    append: appendApprover,
    remove: removeApprover,
    move: moveApprover,
  } = useFieldArray({ control, name: 'approval_chain' });

  const { data: rolesRes } = useRoles({ limit: 100 });
  const roleOptions = useMemo(() => {
    const raw = rolesRes?.data as unknown;
    const list = (
      Array.isArray((raw as { data?: unknown })?.data)
        ? (raw as { data: unknown[] }).data
        : Array.isArray(raw)
          ? raw
          : []
    ) as Array<{ id: string; name: string }>;
    return list.map((r) => ({ label: r.name, value: r.id }));
  }, [rolesRes]);

  useEffect(() => {
    if (settings) {
      reset({
        offer_prefix: settings.offer_prefix,
        offer_expiry_days: settings.offer_expiry_days,
        default_template_id: settings.default_template_id ?? '',
        default_probation_days: settings.default_probation_days ?? null,
        default_notice_period_days: settings.default_notice_period_days ?? null,
        approval_chain: (settings.approval_chain ?? []).map((item) => ({
          role_id: item.role_id ?? '',
          role_name: item.role_name,
          requires_at_ctc_above: item.requires_at_ctc_above,
        })),
        allow_download: settings.allow_download,
        enable_request_changes: settings.enable_request_changes,
        enable_digital_signature: settings.enable_digital_signature,
        auto_welcome_email: settings.auto_welcome_email,
        required_onboarding_documents: settings.required_onboarding_documents || [],
      });
    }
  }, [settings, reset]);

  const onSubmit = (data: UpdateOfferSettingsParams) => {
    // The API rejects an empty string for a UUID field; omit it when nothing is chosen.
    updateSettings({
      ...data,
      default_template_id: data.default_template_id || undefined,
      approval_chain: (data.approval_chain ?? []).map((item) => ({
        role_name: item.role_name,
        ...(item.role_id ? { role_id: item.role_id } : {}),
        ...(item.requires_at_ctc_above != null && !Number.isNaN(item.requires_at_ctc_above)
          ? { requires_at_ctc_above: Number(item.requires_at_ctc_above) }
          : {}),
      })),
    });
  };

  const onInvalid = (formErrors: FieldErrors<UpdateOfferSettingsParams>) => {
    if (formErrors.offer_prefix || formErrors.offer_expiry_days) {
      showToast(
        formErrors.offer_prefix?.message ||
          formErrors.offer_expiry_days?.message ||
          'Please check General settings',
        'error',
      );
      return;
    }
    if (formErrors.default_probation_days || formErrors.default_notice_period_days) {
      showToast(
        formErrors.default_probation_days?.message ||
          formErrors.default_notice_period_days?.message ||
          'Please check the default probation and notice period',
        'error',
      );
      return;
    }
    if (formErrors.approval_chain) {
      showToast('Choose a role for every approver in the approval chain', 'error');
      return;
    }
    if (formErrors.required_onboarding_documents) {
      showToast('Please ensure every onboarding document has a valid name', 'error');
    }
  };

  if (isLoading)
    return (
      <div className={styles.loading}>
        <Loader size="md" />
      </div>
    );
  if (isError || !settings) {
    return (
      <div className={styles.pageContainer}>
        <PageHeader title="Offer settings" />
        <ErrorState title="Couldn't load offer settings" onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <PageHeader
        title="Offer settings"
        subtitle="Numbering, expiry, and what candidates can do with an offer."
        actions={
          <Button type="submit" form="offer-settings-form" variant="primary" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save'}
          </Button>
        }
      />

      <form
        id="offer-settings-form"
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        className={styles.form}
      >
        <div className={styles.card}>
          <section className={styles.tabContent}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Offers</h3>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.label}>
                    Offer number prefix<span className={styles.asterisk}>*</span>
                  </label>
                  <input className={styles.input} {...register('offer_prefix')} placeholder="OFF" />
                  {errors.offer_prefix && (
                    <span className={styles.errorText}>{errors.offer_prefix.message}</span>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>
                    Candidates must respond within (days)<span className={styles.asterisk}>*</span>
                  </label>
                  <input
                    className={styles.input}
                    type="number"
                    min={1}
                    max={365}
                    {...register('offer_expiry_days', { valueAsNumber: true })}
                    placeholder="7"
                  />
                  {errors.offer_expiry_days && (
                    <span className={styles.errorText}>{errors.offer_expiry_days.message}</span>
                  )}
                </div>
                <div className={styles.field}>
                  <Controller
                    name="default_template_id"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label="Default offer letter template"
                        placeholder="None — choose per offer"
                        options={[
                          { label: 'None — choose per offer', value: '' },
                          ...letterTemplates.map((t) => ({ label: t.name, value: t.id })),
                        ]}
                        value={field.value ?? ''}
                        onChange={(value) => field.onChange(String(value))}
                      />
                    )}
                  />
                  {letterTemplates.length === 0 && (
                    <span className={styles.hintText}>
                      No published templates yet.{' '}
                      <Link to="/letter-management/templates/new">Create a template</Link>
                    </span>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="default_probation_days">
                    Default probation (days)
                  </label>
                  <input
                    id="default_probation_days"
                    className={styles.input}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder="e.g. 90"
                    {...register('default_probation_days', { valueAsNumber: true })}
                  />
                  {errors.default_probation_days ? (
                    <span className={styles.errorText}>
                      {errors.default_probation_days.message}
                    </span>
                  ) : (
                    <span className={styles.hintText}>
                      Filled in on new offers. Leave blank for none.
                    </span>
                  )}
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="default_notice_period_days">
                    Default notice period (days)
                  </label>
                  <input
                    id="default_notice_period_days"
                    className={styles.input}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder="e.g. 30"
                    {...register('default_notice_period_days', { valueAsNumber: true })}
                  />
                  {errors.default_notice_period_days ? (
                    <span className={styles.errorText}>
                      {errors.default_notice_period_days.message}
                    </span>
                  ) : (
                    <span className={styles.hintText}>
                      Filled in on new offers. Leave blank for none.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className={styles.tabContent}>
            <div className={styles.cardHeaderBetween}>
              <h3 className={styles.cardTitle}>Approval before sending</h3>
              <Button
                variant="outline"
                size="sm"
                type="button"
                className={styles.addBtn}
                onClick={() => appendApprover({ role_id: '', role_name: '' })}
              >
                <PlusCircle size={14} style={{ marginRight: 4 }} /> Add approver
              </Button>
            </div>
            <div className={styles.cardBody}>
              <p className={styles.hintText}>
                When an offer is sent for the first time, it goes to these approvers in order. Each
                step goes to someone with that role. Add a CTC amount to involve an approver only
                for higher offers.
              </p>
              <div className={styles.documentList}>
                {chainFields.map((field, index) => (
                  <div key={field.id} className={styles.documentRow}>
                    <span className={styles.stepNumber} aria-hidden>
                      {index + 1}
                    </span>
                    <div className={styles.field} style={{ flex: 2 }}>
                      <Controller
                        name={`approval_chain.${index}.role_id`}
                        control={control}
                        render={({ field: roleField }) =>
                          roleOptions.length > 0 ? (
                            <Select
                              placeholder="Choose a role"
                              options={roleOptions}
                              value={
                                roleField.value ||
                                roleOptions.find(
                                  (o) =>
                                    o.label.toLowerCase() ===
                                    (
                                      getValues(`approval_chain.${index}.role_name`) ?? ''
                                    ).toLowerCase(),
                                )?.value ||
                                ''
                              }
                              onChange={(value) => {
                                const option = roleOptions.find((o) => o.value === String(value));
                                roleField.onChange(String(value));
                                setValue(`approval_chain.${index}.role_name`, option?.label ?? '', {
                                  shouldValidate: true,
                                });
                              }}
                            />
                          ) : (
                            <input
                              className={styles.input}
                              placeholder="Role name (e.g. Finance Head)"
                              aria-label={`Approver ${index + 1} role`}
                              {...register(`approval_chain.${index}.role_name`)}
                            />
                          )
                        }
                      />
                      {errors.approval_chain?.[index]?.role_name && (
                        <span className={styles.errorText}>
                          {errors.approval_chain[index]?.role_name?.message}
                        </span>
                      )}
                    </div>
                    <div className={styles.field} style={{ flex: 2 }}>
                      <input
                        className={styles.input}
                        type="number"
                        min={0}
                        inputMode="numeric"
                        placeholder="Only when CTC is above ₹ (optional)"
                        aria-label={`Approver ${index + 1} CTC threshold`}
                        {...register(`approval_chain.${index}.requires_at_ctc_above`, {
                          valueAsNumber: true,
                        })}
                      />
                    </div>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => moveApprover(index, index - 1)}
                      disabled={index === 0}
                      title="Move up"
                      aria-label={`Move approver ${index + 1} up`}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => moveApprover(index, index + 1)}
                      disabled={index === chainFields.length - 1}
                      title="Move down"
                      aria-label={`Move approver ${index + 1} down`}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => removeApprover(index)}
                      title="Remove approver"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {chainFields.length === 0 && (
                  <div className={styles.emptyState}>
                    No approval needed — offers are sent straight to the candidate.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className={styles.tabContent}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Candidate portal</h3>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.toggleList}>
                <ToggleField
                  label="Let candidates download the offer letter (they can always view it)"
                  name="allow_download"
                  control={control}
                />
                <ToggleField
                  label="Let candidates request changes (counter-offer)"
                  name="enable_request_changes"
                  control={control}
                />
                <ToggleField
                  label="Add the digital signature to the offer letter"
                  name="enable_digital_signature"
                  control={control}
                />
                <ToggleField
                  label="Send a welcome email when the offer is accepted"
                  name="auto_welcome_email"
                  control={control}
                />
              </div>
            </div>
          </section>

          <section className={styles.tabContent}>
            <div className={styles.cardHeaderBetween}>
              <h3 className={styles.cardTitle}>Required onboarding documents</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => append({ name: '', is_required: true, description: '' })}
                type="button"
                className={styles.addBtn}
              >
                <PlusCircle size={14} style={{ marginRight: 4 }} /> Add document
              </Button>
            </div>

            <div className={styles.cardBody}>
              <div className={styles.documentList}>
                {fields.map((field, index) => (
                  <div key={field.id} className={styles.documentRow}>
                    <div className={styles.field} style={{ flex: 1 }}>
                      <input
                        className={styles.input}
                        {...register(`required_onboarding_documents.${index}.name`)}
                        placeholder="Document name (e.g. Aadhaar card)"
                        required
                      />
                      {errors.required_onboarding_documents?.[index]?.name && (
                        <span className={styles.errorText}>
                          {errors.required_onboarding_documents[index]?.name?.message}
                        </span>
                      )}
                    </div>
                    <div className={styles.field} style={{ flex: 2 }}>
                      <input
                        className={styles.input}
                        {...register(`required_onboarding_documents.${index}.description`)}
                        placeholder="Description (optional)"
                      />
                    </div>
                    <label className={styles.requiredCheckbox}>
                      <input
                        type="checkbox"
                        {...register(`required_onboarding_documents.${index}.is_required`)}
                      />
                      <span>Required</span>
                    </label>
                    <button
                      type="button"
                      className={styles.removeBtn}
                      onClick={() => remove(index)}
                      title="Remove document"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {fields.length === 0 && (
                  <div className={styles.emptyState}>No required documents yet.</div>
                )}
              </div>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};

const ToggleField = ({
  label,
  name,
  control,
}: {
  label: string;
  name: keyof UpdateOfferSettingsParams;
  control: Control<UpdateOfferSettingsParams>;
}) => (
  <label className={styles.toggleRow}>
    <div className={styles.toggleInfo}>
      <span className={styles.toggleLabel}>{label}</span>
    </div>
    <Controller
      name={name}
      control={control}
      render={({ field }) => <ToggleButton checked={!!field.value} onChange={field.onChange} />}
    />
  </label>
);

export default OfferSettingsPage;
