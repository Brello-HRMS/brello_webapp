import React, { useEffect } from 'react';
import { useForm, Controller, type SubmitHandler, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { Button } from '../../../../components/common/Button/Button';
import { Select, type SelectOption } from '../../../../components/common/Select/Select';
import { MarkdownEditor } from '../../../../components/common/MarkdownEditor/MarkdownEditor';
import { Input } from '../../../../components/ui/Input/Input';
import {
  useAnnouncementDetail,
  useCreateAnnouncement,
  useUpdateAnnouncement,
} from '../../hooks/useAnnouncement';
import { useDepartments } from '../../../department/hooks/useDepartments';
import { useEmployeesDropdown } from '../../../../hooks/useEmployees';
import { showToast } from '../../../ToastFeature/ShowToast';
import {
  announcementSchema,
  type AnnouncementSchemaType,
} from '../../validation/announcementSchema';
import {
  AnnouncementAudienceType,
  AnnouncementPriority,
  AnnouncementPublishType,
} from '../../types/announcementTypes';

import styles from './CreateAnnouncementModal.module.scss';

import type { Announcement } from '../../types/announcementTypes';

interface CreateAnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAnnouncement?: Announcement | null;
}

const PRIORITY_OPTIONS: SelectOption[] = [
  { value: AnnouncementPriority.NORMAL, label: 'Normal' },
  { value: AnnouncementPriority.IMPORTANT, label: 'Important' },
  { value: AnnouncementPriority.URGENT, label: 'Urgent' },
];

const PUBLISH_TYPE_OPTIONS: SelectOption[] = [
  { value: AnnouncementPublishType.INSTANT, label: 'Publish immediately' },
  { value: AnnouncementPublishType.SCHEDULED, label: 'Schedule for later' },
];

const AUDIENCE_OPTIONS: SelectOption[] = [
  { value: AnnouncementAudienceType.ALL, label: 'Entire company' },
  { value: AnnouncementAudienceType.DEPARTMENT, label: 'Specific departments' },
  { value: AnnouncementAudienceType.LOCATION, label: 'Specific locations' },
  { value: AnnouncementAudienceType.EMPLOYEE, label: 'Specific employees' },
];

const DEFAULT_VALUES: AnnouncementSchemaType = {
  title: '',
  description_html: '',
  priority: AnnouncementPriority.NORMAL,
  publish_type: AnnouncementPublishType.INSTANT,
  scheduled_at: '',
  audience_type: AnnouncementAudienceType.ALL,
  department_ids: [],
  location_ids: [],
  employee_ids: [],
  send_push: true,
  send_email: true,
};

export const CreateAnnouncementModal: React.FC<CreateAnnouncementModalProps> = ({
  isOpen,
  onClose,
  editingAnnouncement,
}) => {
  const { createAnnouncement, isCreating } = useCreateAnnouncement();
  const { updateAnnouncement, isUpdating } = useUpdateAnnouncement();
  const { data: detailAnnouncement } = useAnnouncementDetail(
    isOpen && editingAnnouncement?.id ? editingAnnouncement.id : undefined,
  );
  const resolvedAnnouncement = detailAnnouncement ?? editingAnnouncement;
  const isSaving = isCreating || isUpdating;
  const isEditing = !!editingAnnouncement;

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<AnnouncementSchemaType>({
    resolver: zodResolver(announcementSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const publishType = useWatch({ control, name: 'publish_type' });
  const audienceType = useWatch({ control, name: 'audience_type' });
  const selectedDeptIds = useWatch({ control, name: 'department_ids' }) ?? [];
  const selectedEmpIds = useWatch({ control, name: 'employee_ids' }) ?? [];
  const selectedLocationIds = useWatch({ control, name: 'location_ids' }) ?? [];

  const { data: deptRes } = useDepartments(
    { limit: 100 },
    { enabled: isOpen && audienceType === AnnouncementAudienceType.DEPARTMENT },
  );
  const { data: empRes } = useEmployeesDropdown({
    enabled: isOpen && audienceType === AnnouncementAudienceType.EMPLOYEE,
  });

  const departments = deptRes?.data?.data ?? [];
  const employees = empRes?.data ?? [];

  const toggleId = (field: 'department_ids' | 'employee_ids', current: string[], id: string) => {
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    setValue(field, next, { shouldValidate: true });
  };

  useEffect(() => {
    if (resolvedAnnouncement) {
      reset({
        title: resolvedAnnouncement.title,
        description_html: resolvedAnnouncement.description_html ?? '',
        priority: resolvedAnnouncement.priority,
        publish_type: resolvedAnnouncement.publish_type,
        scheduled_at: resolvedAnnouncement.scheduled_at?.slice(0, 16) ?? '',
        audience_type: resolvedAnnouncement.audience?.type ?? AnnouncementAudienceType.ALL,
        department_ids: resolvedAnnouncement.audience?.department_ids ?? [],
        location_ids: resolvedAnnouncement.audience?.location_ids ?? [],
        employee_ids: resolvedAnnouncement.audience?.employee_ids ?? [],
        send_push: resolvedAnnouncement.send_push ?? true,
        send_email: resolvedAnnouncement.send_email ?? true,
      });
    } else {
      reset(DEFAULT_VALUES);
    }
  }, [resolvedAnnouncement, reset]);

  const onSubmit: SubmitHandler<AnnouncementSchemaType> = async (data) => {
    if (
      data.audience_type === AnnouncementAudienceType.DEPARTMENT &&
      data.department_ids.length === 0
    ) {
      showToast('Please select at least one department', 'error');
      return;
    }
    if (
      data.audience_type === AnnouncementAudienceType.EMPLOYEE &&
      data.employee_ids.length === 0
    ) {
      showToast('Please select at least one employee', 'error');
      return;
    }
    if (
      data.audience_type === AnnouncementAudienceType.LOCATION &&
      data.location_ids.length === 0
    ) {
      showToast('Please specify at least one location', 'error');
      return;
    }

    const payload = {
      title: data.title,
      description_html: data.description_html,
      priority: data.priority,
      publish_type: data.publish_type,
      scheduled_at:
        data.publish_type === AnnouncementPublishType.SCHEDULED ? data.scheduled_at : undefined,
      audience: {
        type: data.audience_type,
        department_ids: data.department_ids,
        location_ids: data.location_ids,
        employee_ids: data.employee_ids,
      },
      send_push: data.send_push,
      send_email: data.send_email,
    };

    if (isEditing && editingAnnouncement) {
      await updateAnnouncement({ id: editingAnnouncement.id, data: payload });
    } else {
      await createAnnouncement(payload);
    }

    reset(DEFAULT_VALUES);
    onClose();
  };

  const handleClose = () => {
    reset(DEFAULT_VALUES);
    onClose();
  };

  return (
    <Dialog
      title={isEditing ? 'Edit Announcement' : 'Create Announcement'}
      open={isOpen}
      onClose={handleClose}
      maxWidth="640px"
      position="right"
      actions={
        <div className={styles.footer}>
          <Button variant="secondary" onClick={handleClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit(onSubmit)} disabled={isSaving}>
            {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create'}
          </Button>
        </div>
      }
    >
      <div className={styles.body}>
        <Input
          label="Title"
          required
          placeholder="Enter announcement title"
          error={errors.title?.message}
          {...register('title')}
        />

        <div className={styles.field}>
          <label className={styles.label}>
            Description <span className={styles.asterisk}>*</span>
          </label>
          <Controller
            name="description_html"
            control={control}
            render={({ field }) => (
              <div
                className={`${styles.editorWrapper} ${errors.description_html ? styles.hasError : ''}`}
              >
                <MarkdownEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Write your announcement content here..."
                  height={220}
                />
              </div>
            )}
          />
          {errors.description_html && (
            <span className={styles.errorText}>{errors.description_html.message}</span>
          )}
        </div>

        <div className={styles.row}>
          <Controller
            name="priority"
            control={control}
            render={({ field }) => (
              <Select
                label="Priority"
                required
                options={PRIORITY_OPTIONS}
                value={field.value}
                onChange={(val) => field.onChange(String(val))}
                error={errors.priority?.message}
              />
            )}
          />

          <Controller
            name="publish_type"
            control={control}
            render={({ field }) => (
              <Select
                label="Publish type"
                required
                options={PUBLISH_TYPE_OPTIONS}
                value={field.value}
                onChange={(val) => field.onChange(String(val))}
                error={errors.publish_type?.message}
              />
            )}
          />
        </div>

        {publishType === AnnouncementPublishType.SCHEDULED && (
          <Input
            label="Schedule date & time"
            required
            type="datetime-local"
            error={errors.scheduled_at?.message}
            {...register('scheduled_at')}
          />
        )}

        <Controller
          name="audience_type"
          control={control}
          render={({ field }) => (
            <Select
              label="Audience"
              required
              options={AUDIENCE_OPTIONS}
              value={field.value}
              onChange={(val) => field.onChange(String(val))}
              error={errors.audience_type?.message}
            />
          )}
        />

        {audienceType === AnnouncementAudienceType.DEPARTMENT && (
          <div className={styles.field}>
            <label className={styles.label}>
              Select Departments ({selectedDeptIds.length} selected)
            </label>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                maxHeight: '140px',
                overflowY: 'auto',
                padding: '8px',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
              }}
            >
              {departments.map((dept) => {
                const checked = selectedDeptIds.includes(dept.id);
                return (
                  <label
                    key={dept.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId('department_ids', selectedDeptIds, dept.id)}
                    />
                    <span>{dept.name}</span>
                  </label>
                );
              })}
            </div>
            {errors.department_ids && (
              <span className={styles.errorText}>{errors.department_ids.message}</span>
            )}
          </div>
        )}

        {audienceType === AnnouncementAudienceType.EMPLOYEE && (
          <div className={styles.field}>
            <label className={styles.label}>
              Select Employees ({selectedEmpIds.length} selected)
            </label>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                maxHeight: '140px',
                overflowY: 'auto',
                padding: '8px',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
              }}
            >
              {employees.map((emp) => {
                const checked = selectedEmpIds.includes(emp.id);
                return (
                  <label
                    key={emp.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId('employee_ids', selectedEmpIds, emp.id)}
                    />
                    <span>{emp.name}</span>
                  </label>
                );
              })}
            </div>
            {errors.employee_ids && (
              <span className={styles.errorText}>{errors.employee_ids.message}</span>
            )}
          </div>
        )}

        {audienceType === AnnouncementAudienceType.LOCATION && (
          <Input
            label="Location IDs / Names (comma-separated)"
            placeholder="e.g., Bengaluru, Mumbai"
            value={selectedLocationIds.join(', ')}
            error={errors.location_ids?.message}
            onChange={(e) =>
              setValue(
                'location_ids',
                e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                { shouldValidate: true },
              )
            }
          />
        )}

        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.toggleLabel}>Push notification</span>
            <span className={styles.toggleHint}>Send push alert to mobile devices</span>
          </div>
          <Controller
            name="send_push"
            control={control}
            render={({ field }) => (
              <button
                type="button"
                className={`${styles.toggleBtn} ${field.value ? styles.active : ''}`}
                onClick={() => field.onChange(!field.value)}
              />
            )}
          />
        </div>

        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.toggleLabel}>Email notification</span>
            <span className={styles.toggleHint}>Send email to targeted employees</span>
          </div>
          <Controller
            name="send_email"
            control={control}
            render={({ field }) => (
              <button
                type="button"
                className={`${styles.toggleBtn} ${field.value ? styles.active : ''}`}
                onClick={() => field.onChange(!field.value)}
              />
            )}
          />
        </div>
      </div>
    </Dialog>
  );
};
