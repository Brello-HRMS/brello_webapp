import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, ChevronUp } from 'lucide-react';

import { Dialog, Button, Select } from '../../../components/common';
import { Input } from '../../../components/ui/Input/Input';
import { TextArea } from '../../../components/ui/TextArea/TextArea';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { useClients } from '../../client/hooks/useClients';
import { useCreateProject } from '../hooks/useCreateProject';
import { useUpdateProject } from '../hooks/useUpdateProject';
import { projectSchema, type ProjectFormData } from '../schemas/projectSchema';
import { ProjectStatus, ProjectPriority, ProjectType, type Project } from '../types/projectType';
import { TYPE_OPTIONS, STATUS_OPTIONS, PRIORITY_OPTIONS } from '../constants/projectOptions';
import { Status } from '../../../types/common';

import styles from './AddProjectModal.module.scss';

interface AddProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Client the project belongs to. When omitted, a Client picker is shown. */
  clientId?: string;
  project?: Project;
  /** Called with the new project after it is created. */
  onCreated?: (project: Project) => void;
}

/**
 * Create or edit a client project. Creating needs only a name and type (and a
 * client when opened from the projects list); everything else is under
 * "More options". The team and contracts are managed on the project page.
 */
export const AddProjectModal: React.FC<AddProjectModalProps> = ({
  isOpen,
  onClose,
  clientId,
  project,
  onCreated,
}) => {
  const isEditMode = !!project;
  const needsClient = !isEditMode && !clientId;

  const [showMore, setShowMore] = useState(isEditMode);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [clientError, setClientError] = useState<string | undefined>();

  const createProject = useCreateProject(clientId);
  const updateProject = useUpdateProject();

  const { data: clientsResponse } = useClients(
    { status: Status.ACTIVE, limit: 100, sort_by: 'name' },
    { enabled: isOpen && needsClient },
  );
  const clientOptions = useMemo(
    () => (clientsResponse?.data?.data ?? []).map((c) => ({ label: c.name, value: c.id })),
    [clientsResponse],
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    values: project
      ? {
          name: project.name,
          project_type: project.project_type || ProjectType.INTERNAL,
          project_status: project.project_status || ProjectStatus.ACTIVE,
          priority: project.priority || ProjectPriority.MEDIUM,
          start_date: project.start_date || '',
          end_date: project.end_date || '',
          description: project.description || '',
        }
      : undefined,
    defaultValues: !project
      ? {
          project_type: clientId ? ProjectType.CLIENT : undefined,
          project_status: ProjectStatus.ACTIVE,
          priority: ProjectPriority.MEDIUM,
        }
      : undefined,
  });

  const selectedType = useWatch({ control, name: 'project_type' });
  const selectedStatus = useWatch({ control, name: 'project_status' });
  const selectedPriority = useWatch({ control, name: 'priority' });

  const handleClose = () => {
    setClientError(undefined);
    onClose();
  };

  const onSubmit = (data: ProjectFormData) => {
    // Team and contracts are edited on the project page, never from this form.
    const { team: _team, contracts: _contracts, ...details } = data;
    if (isEditMode && project) {
      updateProject.mutate({ projectId: project.id, data: details }, { onSuccess: handleClose });
      return;
    }
    if (needsClient && !selectedClientId) {
      setClientError('Choose a client');
      return;
    }
    createProject.mutate(
      { ...details, client_id: needsClient ? selectedClientId : undefined },
      {
        onSuccess: (created) => {
          reset();
          setSelectedClientId('');
          handleClose();
          onCreated?.(created);
        },
      },
    );
  };

  const onInvalid = () => {
    if (needsClient && !selectedClientId) setClientError('Choose a client');
    if (errors.start_date || errors.end_date) setShowMore(true);
  };

  const isPending = isEditMode ? updateProject.isPending : createProject.isPending;

  const actions = (
    <div className={styles.modalFooter}>
      <Button
        variant="secondary"
        onClick={handleClose}
        type="button"
        disabled={isPending}
        className={styles.cancelAction}
      >
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleSubmit(onSubmit, onInvalid)}
        isLoading={isPending}
        className={styles.saveAction}
      >
        {isEditMode ? 'Save changes' : 'Create project'}
      </Button>
    </div>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      title={isEditMode ? 'Edit project' : 'New project'}
      maxWidth="500px"
      actions={actions}
      position="right"
    >
      <div className={styles.modalContent}>
        <div className={styles.formGrid}>
          <div className={styles.fullWidth}>
            <Input
              label="Project name"
              required
              {...register('name')}
              error={errors.name?.message}
              placeholder="Enter project name"
            />
          </div>

          {needsClient && (
            <div className={styles.fullWidth}>
              <Select
                label="Client"
                required
                options={clientOptions}
                value={selectedClientId}
                onChange={(val) => {
                  setSelectedClientId(String(val));
                  setClientError(undefined);
                }}
                error={clientError}
                placeholder="Select client"
              />
            </div>
          )}

          <div className={styles.fullWidth}>
            <Select
              label="Project type"
              required
              options={TYPE_OPTIONS}
              value={selectedType}
              onChange={(val) =>
                setValue('project_type', val as ProjectType, { shouldValidate: true })
              }
              error={errors.project_type?.message}
              placeholder="Select type"
            />
          </div>

          <button
            type="button"
            className={`${styles.fullWidth} ${styles.moreToggle}`}
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
          >
            {showMore ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            More options
            <span className={styles.moreHint}>status, priority, dates, description</span>
          </button>

          {showMore && (
            <>
              <Select
                label="Status"
                options={STATUS_OPTIONS}
                value={selectedStatus}
                onChange={(val) => setValue('project_status', val as ProjectStatus)}
                error={errors.project_status?.message}
              />
              <Select
                label="Priority"
                options={PRIORITY_OPTIONS}
                value={selectedPriority}
                onChange={(val) => setValue('priority', val as ProjectPriority)}
                error={errors.priority?.message}
              />
              <Controller
                name="start_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="Start date"
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.start_date?.message}
                  />
                )}
              />
              <Controller
                name="end_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="End date"
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.end_date?.message}
                  />
                )}
              />
              <div className={styles.fullWidth}>
                <TextArea
                  label="Description"
                  {...register('description')}
                  placeholder="Add project description"
                />
              </div>
            </>
          )}
        </div>
        {!isEditMode && (
          <p className={styles.formNote}>
            You can add the team and contracts from the project page after it is created.
          </p>
        )}
      </div>
    </Dialog>
  );
};
