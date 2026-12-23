import { ProjectStatus, ProjectPriority } from '../../types/projectType';

import styles from './ProjectDetailHeader.module.scss';

import type { ReactNode } from 'react';
import type { Project } from '../../types/projectType';

interface ProjectDetailHeaderProps {
  project: Project;
  /** Primary actions (Edit, Change status) shown at the top right. */
  actions?: ReactNode;
}

export const ProjectDetailHeader = ({ project, actions }: ProjectDetailHeaderProps) => {
  const getStatusClass = (status: string) => {
    switch (status) {
      case ProjectStatus.DRAFT:
        return styles.draft;
      case ProjectStatus.ACTIVE:
        return styles.active;
      case ProjectStatus.COMPLETED:
        return styles.completed;
      case ProjectStatus.ON_HOLD:
        return styles.onHold;
      default:
        return '';
    }
  };

  const getPriorityClass = (priority: string) => {
    switch (priority) {
      case ProjectPriority.HIGH:
        return styles.high;
      case ProjectPriority.MEDIUM:
        return styles.medium;
      case ProjectPriority.LOW:
        return styles.low;
      default:
        return '';
    }
  };

  const formattedStatus = project.project_status
    .replace('_', ' ')
    .toLowerCase()
    .replace(/^\w/, (l) => l.toUpperCase());
  const formattedPriority = project.priority
    ? `${project.priority.charAt(0)}${project.priority.slice(1).toLowerCase()} priority`
    : '';
  const formattedType = project.project_type
    ? `${project.project_type.charAt(0)}${project.project_type.slice(1).toLowerCase()}`
    : '';

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className={styles.header}>
      <div className={styles.titleRow}>
        <div className={styles.titleSection}>
          <div className={styles.badges}>
            <span className={`${styles.statusTag} ${getStatusClass(project.project_status)}`}>
              {formattedStatus}
            </span>
            <span className={`${styles.priorityTag} ${getPriorityClass(project.priority)}`}>
              {formattedPriority}
            </span>
          </div>

          <h1 className={styles.title}>{project.name}</h1>

          <div className={styles.metaInfo}>
            {project.client?.name && (
              <>
                <span>{project.client.name}</span>
                <div className={styles.dot} />
              </>
            )}
            <span>{formattedType}</span>
          </div>
        </div>
        {actions && <div className={styles.headerActions}>{actions}</div>}
      </div>

      <div className={styles.dateSection}>
        <div className={styles.dateItem}>
          <span className={styles.dateLabel}>Start date</span>
          <span className={styles.dateValue}>{formatDate(project.start_date)}</span>
        </div>
        <div className={styles.dateItem}>
          <span className={styles.dateLabel}>End date</span>
          <span className={styles.dateValue}>{formatDate(project.end_date)}</span>
        </div>
      </div>
    </div>
  );
};
