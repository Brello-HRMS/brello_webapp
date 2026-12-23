import React, { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Input } from '../../components/ui/Input/Input';
import { Button } from '../../components/ui/Button/Button';
import { Select } from '../../components/common/Select/Select';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import {
  useLetterSettings,
  useUpdateLetterSettings,
} from '../../features/letter-management/hooks/useLetterSettings';
import {
  useSetDefaultSignatory,
  useSignatories,
} from '../../features/letter-management/hooks/useSignatories';
import {
  letterSettingsSchema,
  type LetterSettingsFormInput,
  type LetterSettingsFormOutput,
} from '../../features/letter-management/validation/letterSchemas';

import styles from './LetterSettingsPage.module.scss';

import type { SelectOption } from '../../components/common/Select/Select';
import type { Signatory } from '../../features/letter-management/types/letterTypes';

/**
 * Letter generation only understands this one pattern today (see
 * formatDate() in brello_server letter-management/shared/utils/formatters.ts),
 * so it is the only choice offered.
 */
const DATE_FORMAT_OPTIONS: SelectOption[] = [{ label: 'DD MMM YYYY', value: 'DD MMM YYYY' }];

const formatExample = (pattern: string) => {
  if (pattern !== 'DD MMM YYYY') return pattern;
  const now = new Date();
  const month = now.toLocaleString('en-GB', { month: 'short' });
  return `${String(now.getDate()).padStart(2, '0')} ${month} ${now.getFullYear()}`;
};

interface LetterSettingsPageProps {
  setHeaderActions: (actions: React.ReactNode) => void;
}

const LetterSettingsPage: React.FC<LetterSettingsPageProps> = ({ setHeaderActions }) => {
  const { data: response, isLoading } = useLetterSettings();
  const { mutate: updateSettings, isPending: isSaving } = useUpdateLetterSettings();
  const { data: signatoriesResponse } = useSignatories();
  const { mutate: setDefaultSignatory } = useSetDefaultSignatory();
  const { hasEditAccess } = useModuleAccess(ModuleCode.LETTER_TEMPLATES);

  const settings = response?.data;
  const signatories: Signatory[] = signatoriesResponse?.data || [];

  // The signatory flagged is_default is the one letter generation actually falls back to, so
  // it is the single source of truth — the same flag the Signatories tab's "Set as default" sets.
  const currentDefaultId =
    signatories.find((s) => s.is_default)?.id ?? settings?.default_signatory_id ?? '';

  const signatoryOptions: SelectOption[] = signatories
    .filter((s) => s.status !== 'ARCHIVED')
    .map((s) => ({
      label: `${s.name} — ${s.designation}`,
      value: s.id,
    }));

  const defaultValues: LetterSettingsFormInput = useMemo(
    () => ({
      letter_prefix: '',
      default_signatory_id: '',
      date_format: '',
    }),
    [],
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LetterSettingsFormInput>({
    resolver: zodResolver(letterSettingsSchema),
    defaultValues,
  });

  useEffect(() => {
    if (settings) {
      reset({
        letter_prefix: settings.letter_prefix || '',
        default_signatory_id: currentDefaultId,
        date_format: settings.date_format || DATE_FORMAT_OPTIONS[0].value.toString(),
      });
    }
  }, [settings, currentDefaultId, reset]);

  const onSubmit = (data: LetterSettingsFormOutput) => {
    if (data.default_signatory_id && data.default_signatory_id !== currentDefaultId) {
      setDefaultSignatory(data.default_signatory_id);
    }
    updateSettings({
      letter_prefix: data.letter_prefix,
      default_signatory_id: data.default_signatory_id || undefined,
      date_format: data.date_format,
    });
  };

  const isDisabled = !hasEditAccess || isLoading;

  useEffect(() => {
    setHeaderActions(
      hasEditAccess ? (
        <Button
          variant="primary"
          type="submit"
          form="letter-settings-form"
          isLoading={isSaving}
          disabled={isLoading}
        >
          Save
        </Button>
      ) : undefined,
    );
  }, [setHeaderActions, hasEditAccess, isSaving, isLoading]);

  return (
    <div className={styles.container}>
      <form id="letter-settings-form" onSubmit={handleSubmit(onSubmit)}>
        <div className={styles.card}>
          <div className={styles.header}>
            <h3>Numbering and format</h3>
          </div>
          <div className={styles.content}>
            <Input
              label="Letter number prefix"
              placeholder="e.g., HR"
              required
              error={errors.letter_prefix?.message}
              disabled={isDisabled}
              {...register('letter_prefix')}
            />

            <Controller
              name="date_format"
              control={control}
              render={({ field }) => (
                <div>
                  <Select
                    label="Date format"
                    required
                    options={DATE_FORMAT_OPTIONS}
                    value={field.value || ''}
                    onChange={(value) => field.onChange(String(value))}
                    error={errors.date_format?.message}
                    disabled={isDisabled}
                  />
                  <p className={styles.hint}>Example: {formatExample(field.value || '')}</p>
                </div>
              )}
            />

            <Controller
              name="default_signatory_id"
              control={control}
              render={({ field }) => (
                <Select
                  label="Default signatory"
                  placeholder="Choose a signatory"
                  options={signatoryOptions}
                  value={field.value || ''}
                  onChange={(value) => field.onChange(String(value))}
                  error={errors.default_signatory_id?.message}
                  disabled={isDisabled}
                />
              )}
            />
          </div>
        </div>
      </form>
    </div>
  );
};

export default LetterSettingsPage;
