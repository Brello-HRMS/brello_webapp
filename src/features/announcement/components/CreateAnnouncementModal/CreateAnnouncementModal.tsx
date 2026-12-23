import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Users } from 'lucide-react';
import { useForm, Controller, type SubmitHandler, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Dialog } from '../../../../components/common/Dialog/Dialog';
import { Button } from '../../../../components/common/Button/Button';
import { Select, type SelectOption } from '../../../../components/common/Select/Select';
import { MultiSelect } from '../../../../components/common/MultiSelect/MultiSelect';
import { WarningModal } from '../../../../components/common/WarningModal/WarningModal';
import { Popover } from '../../../../components/common/Popover/Popover';
import { getDashboardStats } from '../../../../api/employees';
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
  AnnouncementStatus,
} from '../../types/announcementTypes';

import styles from './CreateAnnouncementModal.module.scss';

import type { Announcement, CreateAnnouncementPayload } from '../../types/announcementTypes';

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

const AUDIENCE_OPTIONS: SelectOption[] = [
  { value: AnnouncementAudienceType.ALL, label: 'Everyone' },
  { value: AnnouncementAudienceType.DEPARTMENT, label: 'Specific departments' },
  { value: AnnouncementAudienceType.LOCATION, label: 'By work location' },
  { value: AnnouncementAudienceType.EMPLOYEE, label: 'Specific employees' },
];

// Audience "location" matches the employee profile's work location, which is
// one of these values (see the employee form), not a city.
const WORK_LOCATION_OPTIONS = [
  { value: 'ONSITE', label: 'Onsite' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'HYBRID', label: 'Hybrid' },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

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
  // A draft keeps the "Save draft / Publish" choice while it's edited
  const isDraft = !isEditing || editingAnnouncement?.status === AnnouncementStatus.DRAFT;
  const [isPublishMenuOpen, setPublishMenuOpen] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<AnnouncementSchemaType>({
    resolver: zodResolver(announcementSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const publishType = useWatch({ control, name: 'publish_type' });
  const audienceType = useWatch({ control, name: 'audience_type' });
  const watchedDeptIds = useWatch({ control, name: 'department_ids' });
  const watchedEmpIds = useWatch({ control, name: 'employee_ids' });
  const watchedLocationIds = useWatch({ control, name: 'location_ids' });
  const selectedDeptIds = useMemo(() => watchedDeptIds ?? [], [watchedDeptIds]);
  const selectedEmpIds = useMemo(() => watchedEmpIds ?? [], [watchedEmpIds]);
  const selectedLocationIds = useMemo(() => watchedLocationIds ?? [], [watchedLocationIds]);

  const { data: deptRes } = useDepartments(
    { limit: 100 },
    { enabled: isOpen && audienceType === AnnouncementAudienceType.DEPARTMENT },
  );
  const { data: empRes } = useEmployeesDropdown({
    enabled: isOpen && audienceType === AnnouncementAudienceType.EMPLOYEE,
  });

  const departments = useMemo(() => deptRes?.data?.data ?? [], [deptRes]);
  const employees = useMemo(() => empRes?.data ?? [], [empRes]);
  const { data: orgStats } = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: getDashboardStats,
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  });

  const [pendingPayload, setPendingPayload] = useState<CreateAnnouncementPayload | null>(null);
  const sendPush = useWatch({ control, name: 'send_push' });
  const sendEmail = useWatch({ control, name: 'send_email' });

  /** Plain-language "who gets this and how" line, shown in the form and the confirm. */
  const audienceSummary = useMemo(() => {
    let who: string;
    switch (audienceType) {
      case AnnouncementAudienceType.DEPARTMENT:
        who = selectedDeptIds.length
          ? `everyone in ${plural(selectedDeptIds.length, 'department')}`
          : 'no one yet — choose departments';
        break;
      case AnnouncementAudienceType.EMPLOYEE:
        who = selectedEmpIds.length
          ? plural(selectedEmpIds.length, 'person', 'people')
          : 'no one yet — choose employees';
        break;
      case AnnouncementAudienceType.LOCATION:
        who = selectedLocationIds.length
          ? `everyone working ${selectedLocationIds
              .map((id) => WORK_LOCATION_OPTIONS.find((o) => o.value === id)?.label ?? id)
              .join(' or ')}`
          : 'no one yet — choose a work location';
        break;
      default:
        who =
          orgStats?.total_employees != null
            ? `all ${plural(orgStats.total_employees, 'person', 'people')}`
            : 'everyone';
    }
    const channels = [sendEmail && 'email', sendPush && 'push'].filter(Boolean).join(' + ');
    return `Sends to ${who}${channels ? ` by ${channels}` : ' (in-app only)'}`;
  }, [
    audienceType,
    selectedDeptIds.length,
    selectedEmpIds.length,
    selectedLocationIds,
    orgStats,
    sendEmail,
    sendPush,
  ]);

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
      showToast('Please choose at least one work location', 'error');
      return;
    }

    const payload: CreateAnnouncementPayload = {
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

    if (isEditing && editingAnnouncement && !isDraft) {
      await updateAnnouncement({ id: editingAnnouncement.id, data: payload });
      reset(DEFAULT_VALUES);
      onClose();
      return;
    }
    // Publishing reaches people, so confirm with a summary first. For a draft
    // being edited, save_as_draft: false takes it out of draft.
    setPendingPayload(isEditing ? { ...payload, save_as_draft: false } : payload);
  };

  const confirmPublish = async () => {
    if (!pendingPayload) return;
    try {
      if (isEditing && editingAnnouncement) {
        await updateAnnouncement({ id: editingAnnouncement.id, data: pendingPayload });
      } else {
        await createAnnouncement(pendingPayload);
      }
      setPendingPayload(null);
      reset(DEFAULT_VALUES);
      onClose();
    } catch {
      // The hook shows the error toast; keep the confirm open to retry.
    }
  };

  /** Saves what's there so far without publishing. Only a title is needed. */
  const saveDraft = async () => {
    const data = getValues();
    if (!data.title.trim()) {
      setError('title', { message: 'Add a title to save a draft' });
      return;
    }
    const payload: CreateAnnouncementPayload = {
      title: data.title.trim(),
      description_html: data.description_html,
      priority: data.priority,
      publish_type: data.publish_type,
      scheduled_at:
        data.publish_type === AnnouncementPublishType.SCHEDULED && data.scheduled_at
          ? data.scheduled_at
          : undefined,
      audience: {
        type: data.audience_type,
        department_ids: data.department_ids,
        location_ids: data.location_ids,
        employee_ids: data.employee_ids,
      },
      send_push: data.send_push,
      send_email: data.send_email,
      save_as_draft: true,
    };
    try {
      if (isEditing && editingAnnouncement) {
        await updateAnnouncement({ id: editingAnnouncement.id, data: payload });
      } else {
        await createAnnouncement(payload);
      }
      reset(DEFAULT_VALUES);
      onClose();
    } catch {
      // The hook shows the error toast; keep the form open.
    }
  };

  const submitAs = (type: AnnouncementPublishType) => {
    setValue('publish_type', type);
    void handleSubmit(onSubmit)();
  };

  const handleClose = () => {
    setPendingPayload(null);
    reset(DEFAULT_VALUES);
    onClose();
  };

  const isScheduling = publishType === AnnouncementPublishType.SCHEDULED;
  const formatSchedule = (value?: string) =>
    value
      ? new Date(value).toLocaleString('en-IN', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

  return (
    <>
      <Dialog
        title={isEditing ? 'Edit announcement' : 'New announcement'}
        open={isOpen}
        onClose={handleClose}
        maxWidth="640px"
        position="right"
        actions={
          <div className={styles.footer}>
            <Button variant="secondary" onClick={handleClose} disabled={isSaving}>
              Cancel
            </Button>
            {!isDraft ? (
              <Button variant="primary" onClick={handleSubmit(onSubmit)} disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save changes'}
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={() => void saveDraft()} disabled={isSaving}>
                  Save draft
                </Button>
                {isScheduling ? (
                  <Button
                    variant="primary"
                    onClick={() => submitAs(AnnouncementPublishType.SCHEDULED)}
                    disabled={isSaving}
                  >
                    Schedule
                  </Button>
                ) : (
                  <div className={styles.splitButton}>
                    <Button
                      variant="primary"
                      className={styles.splitMain}
                      onClick={() => submitAs(AnnouncementPublishType.INSTANT)}
                      disabled={isSaving}
                    >
                      Publish now
                    </Button>
                    <Popover
                      isOpen={isPublishMenuOpen}
                      setIsOpen={setPublishMenuOpen}
                      dropdownClassName={styles.splitMenu}
                      trigger={
                        <Button
                          variant="primary"
                          className={styles.splitToggle}
                          disabled={isSaving}
                          aria-label="More publish options"
                          aria-haspopup="menu"
                          aria-expanded={isPublishMenuOpen}
                        >
                          <ChevronDown size={16} />
                        </Button>
                      }
                      items={[
                        {
                          title: 'Schedule…',
                          action: () => setValue('publish_type', AnnouncementPublishType.SCHEDULED),
                        },
                      ]}
                    />
                  </div>
                )}
              </>
            )}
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

          {isScheduling && (
            <div className={styles.field}>
              <Input
                label="Publish on"
                required
                type="datetime-local"
                error={errors.scheduled_at?.message}
                {...register('scheduled_at')}
              />
              {isDraft && (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => setValue('publish_type', AnnouncementPublishType.INSTANT)}
                >
                  Publish now instead
                </button>
              )}
            </div>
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
            <MultiSelect
              label="Departments"
              required
              placeholder="Search departments"
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
              value={selectedDeptIds}
              onChange={(ids) =>
                setValue('department_ids', ids.map(String), { shouldValidate: true })
              }
              error={errors.department_ids?.message}
            />
          )}

          {audienceType === AnnouncementAudienceType.EMPLOYEE && (
            <MultiSelect
              label="Employees"
              required
              placeholder="Search employees"
              options={employees.map((e) => ({ value: e.id, label: e.name }))}
              value={selectedEmpIds}
              onChange={(ids) =>
                setValue('employee_ids', ids.map(String), { shouldValidate: true })
              }
              error={errors.employee_ids?.message}
            />
          )}

          {audienceType === AnnouncementAudienceType.LOCATION && (
            <MultiSelect
              label="Work location"
              required
              placeholder="Choose work locations"
              options={WORK_LOCATION_OPTIONS}
              value={selectedLocationIds}
              onChange={(ids) =>
                setValue('location_ids', ids.map(String), { shouldValidate: true })
              }
              error={errors.location_ids?.message}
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
          <p className={styles.audienceSummary}>
            <Users size={16} />
            {audienceSummary}
          </p>
        </div>
      </Dialog>
      <WarningModal
        isOpen={!!pendingPayload}
        onClose={() => setPendingPayload(null)}
        title={
          pendingPayload?.publish_type === AnnouncementPublishType.SCHEDULED
            ? `Schedule for ${formatSchedule(pendingPayload.scheduled_at)}?`
            : 'Publish now?'
        }
        description={`"${pendingPayload?.title ?? ''}" — ${audienceSummary}.`}
        actionLabel={
          isSaving
            ? 'Saving...'
            : pendingPayload?.publish_type === AnnouncementPublishType.SCHEDULED
              ? 'Schedule'
              : 'Publish now'
        }
        isActionLoading={isSaving}
        onAction={confirmPublish}
      />
    </>
  );
};
