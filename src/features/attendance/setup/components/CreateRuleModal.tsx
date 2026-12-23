import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog, Button, Select, ToggleButton } from '../../../../components/common';
import { LocationPickerMap } from '../../../../components/common/LocationPickerMap/LocationPickerMap';
import { Input } from '../../../../components/ui/Input/Input';
import { useRules } from '../hooks/useRules';
import { useShifts } from '../hooks/useShifts';
import { useWeeklyOffs } from '../hooks/useWeeklyOffs';
import { Status, type ApiError } from '../../../../types/common';
import { createRuleSchema } from '../../validation/attendanceSchemas';

import styles from './CreateShiftModal.module.scss';

import type { IRule, ICreateRuleForm } from '../types/setupTypes';

interface CreateRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: IRule | null;
}

const getInitialForm = (data?: IRule | null): ICreateRuleForm => ({
  name: data?.name ?? '',
  shift_id: data?.shift_id ?? '',
  weekly_off_id: data?.weekly_off_id ?? '',
  overtime_after_hours: data?.overtime_after_hours ?? 8,
  overtime_multiplier: data?.overtime_multiplier ?? 1.5,
  require_geo_fencing: data?.require_geo_fencing ?? false,
  allow_multiple_checkins: data?.allow_multiple_checkins ?? false,
  geo_fence: data?.geo_fence
    ? {
        office_name: data.geo_fence.office_name,
        latitude: Number(data.geo_fence.latitude),
        longitude: Number(data.geo_fence.longitude),
        radius_meters: data.geo_fence.radius_meters,
      }
    : undefined,
});

// Parent should pass key={initialData?.id ?? 'new'} to force remount
const CreateRuleModal: React.FC<CreateRuleModalProps> = ({ isOpen, onClose, initialData }) => {
  const [localStatus, setLocalStatus] = useState<string>(initialData?.status ?? Status.ACTIVE);
  const [statusError, setStatusError] = useState<string | null>(null);

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<ICreateRuleForm>({
    resolver: zodResolver(createRuleSchema) as never,
    defaultValues: getInitialForm(initialData),
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const requireGeoFencing = watch('require_geo_fencing');

  const { createRule, isCreating, updateRule, isUpdating, changeRuleStatus, isChangingStatus } =
    useRules();
  const { shifts } = useShifts();
  const { weeklyOffs } = useWeeklyOffs();

  const isEditing = !!initialData;
  const isSaving = isCreating || isUpdating || isChangingStatus;

  const shiftOptions = shifts.map((s) => ({ label: s.name, value: s.id }));
  const weeklyOffOptions = weeklyOffs.map((w) => ({ label: w.name, value: w.id }));

  const onSubmit = handleSubmit(async (data) => {
    if (isEditing && initialData && localStatus !== initialData.status) {
      try {
        await changeRuleStatus({ id: initialData.id, status: localStatus });
        setStatusError(null);
      } catch (err) {
        setStatusError((err as ApiError)?.response?.data?.message || 'Failed to update status');
        return;
      }
    }

    try {
      if (isEditing && initialData) {
        await updateRule({ id: initialData.id, data });
      } else {
        await createRule(data);
      }
      onClose();
    } catch {
      // error handled in hook
    }
  });

  const actions = (
    <>
      <Button variant="secondary" onClick={onClose} style={{ flex: 1 }} disabled={isSaving}>
        Cancel
      </Button>
      <Button variant="primary" onClick={onSubmit} style={{ flex: 1 }} disabled={isSaving}>
        {isSaving ? 'Saving...' : isEditing ? 'Update' : 'Save'}
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Rule' : 'Create Rule'}
      position="right"
      maxWidth="480px"
      actions={actions}
    >
      <div className={styles.formSection}>
        <div style={{ marginBottom: '16px' }}>
          <Input
            label="Rule Name*"
            placeholder="e.g., Developer Shift"
            {...register('name')}
            error={errors.name?.message}
            required
          />
        </div>
        <div style={{ marginBottom: '16px' }}>
          <Controller
            name="shift_id"
            control={control}
            render={({ field }) => (
              <Select
                label="Select Shift*"
                options={shiftOptions}
                value={field.value}
                onChange={(v) => field.onChange(String(v))}
                error={errors.shift_id?.message}
                required
              />
            )}
          />
        </div>
        <div style={{ marginBottom: '16px' }}>
          <Controller
            name="weekly_off_id"
            control={control}
            render={({ field }) => (
              <Select
                label="Weekly Off Pattern*"
                options={weeklyOffOptions}
                value={field.value}
                onChange={(v) => field.onChange(String(v))}
                error={errors.weekly_off_id?.message}
                required
              />
            )}
          />
        </div>
      </div>

      <div className={styles.formSection}>
        <div className={styles.sectionTitle}>WORKING HOUR LOGIC</div>
        <div className={styles.row}>
          <Input
            label="Overtime After (hrs)*"
            type="number"
            {...register('overtime_after_hours', { valueAsNumber: true })}
            error={errors.overtime_after_hours?.message}
            required
          />
          <Input
            label="Overtime Multiplier*"
            type="number"
            {...register('overtime_multiplier', { valueAsNumber: true })}
            error={errors.overtime_multiplier?.message}
            required
          />
        </div>
      </div>

      <div className={styles.formSection}>
        <div className={styles.sectionTitle}>CHECK-IN RULES</div>
        <div className={styles.toggleRow}>
          <span className={styles.toggleLabel}>Geo-Fencing Mandatory</span>
          <Controller
            name="require_geo_fencing"
            control={control}
            render={({ field }) => <ToggleButton checked={field.value} onChange={field.onChange} />}
          />
        </div>

        {requireGeoFencing && (
          <div
            style={{
              marginTop: '16px',
              padding: '16px',
              backgroundColor: 'var(--color-gray-50)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 500, marginBottom: '12px' }}>
              Location Details
            </div>
            <Controller
              name="geo_fence"
              control={control}
              render={({ field }) => (
                <LocationPickerMap
                  value={field.value}
                  onChange={(loc) =>
                    field.onChange({
                      office_name: loc.office_name,
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      radius_meters: loc.radius_meters,
                    })
                  }
                  showRadius
                />
              )}
            />
            {(errors.geo_fence?.message ||
              errors.geo_fence?.office_name?.message ||
              errors.geo_fence?.radius_meters?.message) && (
              <p style={{ fontSize: '12px', color: 'var(--color-error)', marginTop: '8px' }}>
                {errors.geo_fence?.message ||
                  errors.geo_fence?.office_name?.message ||
                  errors.geo_fence?.radius_meters?.message}
              </p>
            )}
          </div>
        )}

        <div className={styles.toggleRow} style={{ marginTop: '16px' }}>
          <span className={styles.toggleLabel}>Allow Multiple Check-ins</span>
          <Controller
            name="allow_multiple_checkins"
            control={control}
            render={({ field }) => (
              <ToggleButton checked={field.value ?? false} onChange={field.onChange} />
            )}
          />
        </div>
      </div>

      {isEditing && (
        <div className={styles.formSection}>
          <div className={styles.sectionTitle}>STATUS</div>
          <div className={styles.toggleRow}>
            <div>
              <span className={styles.toggleLabel}>
                {localStatus === Status.ACTIVE ? 'Active' : 'Inactive'}
              </span>
              {statusError && (
                <p style={{ fontSize: '12px', color: 'var(--color-error)', marginTop: '4px' }}>
                  {statusError}
                </p>
              )}
            </div>
            <ToggleButton
              checked={localStatus === Status.ACTIVE}
              onChange={(v) => {
                setLocalStatus(v ? Status.ACTIVE : Status.INACTIVE);
                setStatusError(null);
              }}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
};

export default CreateRuleModal;
