import React, { useState } from 'react';
import { History, MoreVertical, Edit2, Trash2, EyeOff, Eye } from 'lucide-react';

import { Popover, StatusBadge } from '../../../../components/common';

import styles from './PolicyAccordionItem.module.scss';

import type { Policy } from '../../types/policyType';

interface PolicyAccordionItemProps {
  policy: Policy;
  /** Row click — opens the policy */
  onOpen: (policy: Policy) => void;
  /** Admin-only actions; when none are given the row has no "⋯" menu */
  onEdit?: (policy: Policy) => void;
  onToggleStatus?: (policy: Policy) => void;
  onDelete?: (policy: Policy) => void;
}

export const PolicyAccordionItem: React.FC<PolicyAccordionItemProps> = ({
  policy,
  onOpen,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const isInactive = policy.status === 'INACTIVE';

  const run = (fn: (p: Policy) => void) => () => {
    fn(policy);
    setIsPopoverOpen(false);
  };

  const menuItems = [
    onEdit && { icon: <Edit2 size={16} />, title: 'Edit', action: run(onEdit) },
    onToggleStatus && {
      icon: isInactive ? <Eye size={16} /> : <EyeOff size={16} />,
      title: isInactive ? 'Activate' : 'Deactivate',
      action: run(onToggleStatus),
    },
    onDelete && {
      icon: <Trash2 size={16} />,
      title: 'Delete',
      action: run(onDelete),
      className: styles.danger,
    },
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div
      className={`${styles.policyItem} ${isInactive ? styles.inactive : ''}`}
      onClick={() => onOpen(policy)}
    >
      <div
        className={styles.mainContent}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(policy);
          }
        }}
      >
        <div className={styles.titleRow}>
          <h4 className={styles.title}>{policy.title}</h4>
          {isInactive && <StatusBadge status="INACTIVE" />}
        </div>
        {policy.description && <p className={styles.description}>{policy.description}</p>}
      </div>

      <div className={styles.metaAction}>
        <div className={styles.metaData}>
          <History size={16} />
          <span>
            Updated{' '}
            {policy.updated_at
              ? new Date(policy.updated_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '—'}
          </span>
        </div>

        {menuItems.length > 0 && (
          <div onClick={(e) => e.stopPropagation()}>
            <Popover
              isOpen={isPopoverOpen}
              setIsOpen={setIsPopoverOpen}
              trigger={
                <button
                  type="button"
                  className={styles.actionButton}
                  aria-label={`More actions for ${policy.title}`}
                  onClick={() => setIsPopoverOpen(!isPopoverOpen)}
                >
                  <MoreVertical size={20} />
                </button>
              }
              items={menuItems}
            />
          </div>
        )}
      </div>
    </div>
  );
};
