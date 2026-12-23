import React, { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

import { Popover } from '../../../../components/common/Popover/Popover';

import styles from './RowActionsMenu.module.scss';

export interface RowAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

interface RowActionsMenuProps {
  /** Only the actions that are valid for this row and allowed for this user */
  actions: RowAction[];
  label?: string;
}

/** "⋯" menu for a row or card. Renders nothing when there is nothing to do. */
export const RowActionsMenu: React.FC<RowActionsMenuProps> = ({ actions, label = 'Actions' }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (actions.length === 0) return null;

  return (
    // Clicks inside the menu must not open the row/card underneath
    <div onClick={(e) => e.stopPropagation()} className={styles.wrapper}>
      <Popover
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        trigger={
          <button
            type="button"
            className={styles.trigger}
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
          >
            <MoreHorizontal size={18} />
          </button>
        }
        items={actions.map((a) => ({
          title: a.label,
          icon: a.icon,
          action: a.onClick,
          className: a.danger ? styles.danger : undefined,
        }))}
        dropdownClassName={styles.dropdown}
      />
    </div>
  );
};
