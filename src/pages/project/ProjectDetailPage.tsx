import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';

import { Button, ErrorState, Select } from '../../components/common';
import { useProject } from '../../features/project/hooks/useProject';
import { useUpdateProject } from '../../features/project/hooks/useUpdateProject';
import { ProjectDetailHeader } from '../../features/project/components/ProjectDetail/ProjectDetailHeader';
import { ProjectTeamTable } from '../../features/project/components/ProjectDetail/ProjectTeamTable';
import { ProjectContractSummary } from '../../features/project/components/ProjectDetail/ProjectContractSummary';
import { EntityActivity } from '../../features/audit/components/EntityActivity';
import { AddProjectMemberDialog } from '../../features/project/components/ProjectDetail/AddProjectMemberDialog';
import { AddProjectModal } from '../../features/project/components/AddProjectModal';
import { STATUS_OPTIONS } from '../../features/project/constants/projectOptions';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './ProjectDetailPage.module.scss';

import type { Project, ProjectStatus } from '../../features/project/types/projectType';

const ProjectDetailPage = () => {
  const { clientId, projectId } = useParams<{ clientId: string; projectId: string }>();
  const { data: response, isLoading, isError, refetch } = useProject(projectId || '');
  const { hasEditAccess } = useModuleAccess(ModuleCode.PROJECT_PROJECTS);
  const updateProject = useUpdateProject();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);

  const project = response?.data;
  useBreadcrumbLabel(projectId, project?.name);
  useBreadcrumbLabel(clientId, project?.client?.name);

  // The employee route (/project/me/:projectId) has no client id: read-only.
  const canEdit = Boolean(clientId) && hasEditAccess;

  if (isLoading) {
    return <div className={styles.container}>Loading project details...</div>;
  }

  if (isError && !project) {
    return (
      <div className={styles.container}>
        <ErrorState title="Couldn't load this project" onRetry={() => refetch()} />
      </div>
    );
  }

  if (!project) {
    return <div className={styles.container}>Project not found.</div>;
  }

  const changeStatus = (status: ProjectStatus) => {
    if (status === project.project_status) return;
    const p: Project = project;
    updateProject.mutate({
      projectId: p.id,
      data: {
        name: p.name,
        project_type: p.project_type,
        project_status: status,
        priority: p.priority,
        start_date: p.start_date,
        end_date: p.end_date,
        description: p.description ?? undefined,
      },
    });
  };

  return (
    <div className={styles.container}>
      <ProjectDetailHeader
        project={project}
        actions={
          canEdit && (
            <>
              <div className={styles.statusSelect}>
                <Select
                  options={STATUS_OPTIONS}
                  value={project.project_status}
                  onChange={(val) => changeStatus(val as ProjectStatus)}
                  labelPrefix="Status: "
                  disabled={updateProject.isPending}
                />
              </div>
              <Button variant="secondary" onClick={() => setIsEditOpen(true)}>
                <Pencil size={16} /> Edit
              </Button>
            </>
          )
        }
      />
      <ProjectTeamTable
        project={project}
        onAddMember={canEdit ? () => setIsAddMemberOpen(true) : undefined}
      />
      <ProjectContractSummary project={project} canEdit={canEdit} />
      <EntityActivity entityType="project" entityId={project.id} />

      {canEdit && (
        <>
          <AddProjectModal
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            clientId={project.client_id}
            project={project}
          />
          <AddProjectMemberDialog
            open={isAddMemberOpen}
            onClose={() => setIsAddMemberOpen(false)}
            project={project}
          />
        </>
      )}
    </div>
  );
};

export default ProjectDetailPage;
