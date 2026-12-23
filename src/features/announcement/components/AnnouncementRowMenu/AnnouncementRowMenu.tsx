import React, { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

import { Popover, type PopoverAction } from '../../../../components/common';

import styles from './AnnouncementRowMenu.module.scss';

interface AnnouncementRowMenuProps {
  items: PopoverAction[];
  label?: string;
}

/** "⋯" menu for a table row. Clicks don't reach the row's own click handler. */
export const AnnouncementRowMenu: React.FC<AnnouncementRowMenuProps> = ({
  items,
  label = 'More actions',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  if (items.length === 0) return null;

  return (
    <div
      className={styles.wrapper}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      role="presentation"
    >
      <Popover
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        dropdownClassName={styles.menu}
        trigger={
          <button type="button" className={styles.trigger} aria-label={label} title={label}>
            <MoreHorizontal size={16} />
          </button>
        }
        items={items.map((item) => ({
          ...item,
          action: () => {
            setIsOpen(false);
            item.action();
          },
        }))}
      />
    </div>
  );
};
