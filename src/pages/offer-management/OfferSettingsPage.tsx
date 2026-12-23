import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  useForm,
  useFieldArray,
  Controller,
  type Control,
  type FieldErrors,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusCircle, Trash2 } from 'lucide-react';

import { Button, ErrorState, PageHeader, Select, ToggleButton } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import {
  useOfferSettings,
  useUpdateOfferSettings,
} from '../../features/offer-management/hooks/useOffers';
import { useOfferLetterTemplates } from '../../features/offer-management/hooks/useOfferLetterTemplates';
import { offerSettingsSchema } from '../../features/offer-management/validation/offerSchemas';
import { showToast } from '../../features/ToastFeature/ShowToast';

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
    formState: { errors },
  } = useForm<UpdateOfferSettingsParams>({
    resolver: zodResolver(offerSettingsSchema) as never,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'required_onboarding_documents',
  });

  useEffect(() => {
    if (settings) {
      reset({
        offer_prefix: settings.offer_prefix,
        offer_expiry_days: settings.offer_expiry_days,
        default_template_id: settings.default_template_id ?? '',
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
    updateSettings({ ...data, default_template_id: data.default_template_id || undefined });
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
