import { Plus, Users } from 'lucide-react';

import { Button } from '../../../../components/common';

import styles from './ProjectTeamTable.module.scss';

import type { Project, ProjectUser } from '../../types/projectType';

interface ProjectTeamTableProps {
  project: Project;
  /** Shown as an "Add member" button when the viewer can edit the project. */
  onAddMember?: () => void;
}

interface UserAvatarProps {
  user: ProjectUser;
}

const UserAvatar = ({ user }: UserAvatarProps) => {
  const initials =
    `${user.first_name?.charAt(0) ?? ''}${user.last_name?.charAt(0) ?? ''}`.toUpperCase();

  if (user.avatar) {
    return (
      <img
        src={user.avatar}
        alt={`${user.first_name} ${user.last_name}`}
        className={styles.avatarImg}
      />
    );
  }

  return <div className={styles.avatar}>{initials}</div>;
};

export const ProjectTeamTable = ({ project, onAddMember }: ProjectTeamTableProps) => {
  const team = project.team ?? [];
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>
          <Users size={18} className={styles.icon} />
          Team
        </h3>
        {onAddMember && (
          <Button variant="secondary" onClick={onAddMember}>
            <Plus size={16} /> Add member
          </Button>
        )}
      </div>
      {team.length === 0 && (
        <p className={styles.empty}>
          No one is on this project yet.
          {onAddMember ? ' Add members so they can log time against it.' : ''}
        </p>
      )}
      <div className={styles.membersGrid}>
        {team.map((member) => (
          <div key={member.id} className={styles.memberCard}>
            <div className={styles.cardMain}>
              <UserAvatar user={member.user} />
              {member.is_lead && <span className={styles.employeeId}>Lead</span>}
              <span className={styles.memberName}>
                {member.user.first_name} {member.user.last_name}
              </span>
            </div>
            <div className={styles.roleSection}>
              <span className={styles.roleLabel}>Role</span>
              <span className={styles.roleValue}>{member.role || 'Member'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
