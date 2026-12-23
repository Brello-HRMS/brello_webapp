import React from 'react';

import { Checkbox, StatusBadge } from '../../../../components/common';
import {
  RowActionsMenu,
  type RowAction,
} from '../../../department/components/MasterList/RowActionsMenu';
import { Status } from '../../../../types/common';
import { resolveAssetUrl } from '../../../../utils/assetUrl';
import { getInitials } from '../../utils/employeeDisplay';

import styles from './EmployeeCard.module.scss';

import type { Employee } from '../../types/employeeType';

export interface EmployeeCardProps {
  employee: Employee;
  /** Opens the profile; ignored for inactive employees */
  onView?: () => void;
  actions?: RowAction[];
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

/** Directory grid card. Click opens the profile; the checkbox selects it. */
export const EmployeeCard: React.FC<EmployeeCardProps> = ({
  employee,
  onView,
  actions = [],
  isSelected = false,
  onToggleSelect,
}) => {
  const { id, firstName, lastName, status, employeeStatus, avatar, designation, department } =
    employee;
  const canOpen = status !== Status.INACTIVE && !!onView;
  const shortId = `EMP-${id.substring(0, 3).toUpperCase()}`;
  const fullName = `${firstName} ${lastName}`;

  return (
    <div
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      onClick={canOpen ? onView : undefined}
      onKeyDown={(e) => {
        if (canOpen && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onView?.();
        }
      }}
      role={canOpen ? 'link' : undefined}
      tabIndex={canOpen ? 0 : undefined}
      style={{ cursor: canOpen ? 'pointer' : 'default' }}
    >
      <div className={styles.cardControls} onClick={(e) => e.stopPropagation()}>
        {onToggleSelect && (
          <Checkbox
            checked={isSelected}
            onChange={onToggleSelect}
            aria-label={`Select ${fullName}`}
          />
        )}
        <RowActionsMenu actions={actions} label={`Actions for ${fullName}`} />
      </div>

      <div className={styles.avatarContainer}>
        {avatar ? (
          <img
            src={resolveAssetUrl(avatar) ?? undefined}
            alt={fullName}
            className={styles.avatar}
          />
        ) : (
          <div className={styles.avatarFallback}>{getInitials(firstName, lastName)}</div>
        )}
      </div>

      <div className={styles.content}>
        <span className={styles.employeeId}>{shortId}</span>
        <h3 className={styles.name}>{fullName}</h3>
      </div>

      <div className={styles.detailsBox}>
        <div className={styles.detailRow}>
          <span className={styles.detailLabel}>Designation</span>
          <span className={styles.detailValue}>{designation || employee.role || '—'}</span>
        </div>
        <div className={styles.detailRow}>
          <span className={styles.detailLabel}>Department</span>
          <span className={styles.detailValue}>{department || '—'}</span>
        </div>
      </div>

      <div className={styles.footer}>
        <StatusBadge status={employeeStatus || (status as Status)} />
      </div>
    </div>
  );
};
