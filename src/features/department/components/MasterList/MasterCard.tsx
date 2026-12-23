import React from 'react';

import { AvatarGroup } from '../../../../components/common/AvatarGroup/AvatarGroup';
import { StatusBadge } from '../../../../components/common/StatusBadge/StatusBadge';
import { Checkbox } from '../../../../components/common/Checkbox/Checkbox';

import { RowActionsMenu, type RowAction } from './RowActionsMenu';
import styles from './MasterCard.module.scss';

import type { Status } from '../../../../types/common';

interface MasterCardProps {
  name: string;
  code: string;
  status: Status | string;
  icon: React.ReactNode;
  memberAvatars?: string[];
  actions: RowAction[];
  onOpen?: () => void;
  isSelected: boolean;
  onToggleSelect: () => void;
}

/** Grid card for a department or designation. Click opens it; the checkbox selects it. */
export const MasterCard: React.FC<MasterCardProps> = ({
  name,
  code,
  status,
  icon,
  memberAvatars,
  actions,
  onOpen,
  isSelected,
  onToggleSelect,
}) => (
  <div
    className={`${styles.card} ${isSelected ? styles.selected : ''}`}
    onClick={onOpen}
    role={onOpen ? 'link' : undefined}
    tabIndex={onOpen ? 0 : undefined}
    onKeyDown={(e) => {
      if (onOpen && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onOpen();
      }
    }}
    style={{ cursor: onOpen ? 'pointer' : 'default' }}
  >
    <div className={styles.header}>
      <div className={styles.iconWrapper}>{icon}</div>
      <div className={styles.headerActions} onClick={(e) => e.stopPropagation()}>
        <Checkbox checked={isSelected} onChange={onToggleSelect} aria-label={`Select ${name}`} />
        <RowActionsMenu actions={actions} label={`Actions for ${name}`} />
      </div>
    </div>

    <div className={styles.content}>
      <h3 className={styles.name}>{name}</h3>
      <p className={styles.code}>Code: {code}</p>
    </div>

    <div className={styles.footer}>
      {memberAvatars ? <AvatarGroup avatars={memberAvatars} max={3} size={24} /> : <span />}
      <StatusBadge status={status} />
    </div>
  </div>
);
