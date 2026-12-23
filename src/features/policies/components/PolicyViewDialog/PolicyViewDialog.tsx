import React from 'react';
import { FilePen } from 'lucide-react';

import { Dialog, Button, MarkdownEditor, StatusBadge } from '../../../../components/common';

import styles from './PolicyViewDialog.module.scss';

import type { Policy } from '../../types/policyType';

interface PolicyViewDialogProps {
  open: boolean;
  policy: Policy | null;
  onClose: () => void;
  /** Opens the edit drawer. Omit for read-only viewers. */
  onEdit?: (policy: Policy) => void;
  /** Switches the policy between active and inactive. Omit for read-only viewers. */
  onToggleStatus?: (policy: Policy) => void;
  isTogglingStatus?: boolean;
  isLoading?: boolean;
}

/** Read-only view of a policy, with Edit and Activate/Deactivate for admins. */
export const PolicyViewDialog: React.FC<PolicyViewDialogProps> = ({
  open,
  policy,
  onClose,
  onEdit,
  onToggleStatus,
  isTogglingStatus,
  isLoading,
}) => {
  if (!policy && !isLoading) return null;

  const isInactive = policy?.status === 'INACTIVE';
  const hasActions = !!(onEdit || onToggleStatus);

  const actions = hasActions ? (
    <div className={styles.actions}>
      {onToggleStatus && (
        <Button
          variant="secondary"
          type="button"
          onClick={() => policy && onToggleStatus(policy)}
          isLoading={isTogglingStatus}
          disabled={isLoading || !policy || isTogglingStatus}
        >
          {isInactive ? 'Activate' : 'Deactivate'}
        </Button>
      )}
      {onEdit && (
        <Button
          variant="primary"
          type="button"
          onClick={() => policy && onEdit(policy)}
          disabled={isLoading || !policy}
        >
          <FilePen size={16} />
          Edit policy
        </Button>
      )}
    </div>
  ) : undefined;

  return (
    <Dialog
      title={policy?.title || 'Loading policy...'}
      description={policy?.description}
      open={open}
      onClose={onClose}
      actions={actions}
      maxWidth="480px"
      position="right"
    >
      <div className={styles.content}>
        {hasActions && isInactive && (
          <div className={styles.statusRow}>
            <StatusBadge status="INACTIVE" />
            <span>Employees can't see this policy.</span>
          </div>
        )}
        {isLoading ? (
          <div className={styles.loadingState}>
            <p>Loading policy...</p>
          </div>
        ) : policy?.content ? (
          <div className={styles.richContent}>
            <MarkdownEditor value={policy.content} previewOnly />
          </div>
        ) : (
          <p className={styles.placeholder}>This policy has no content yet.</p>
        )}
      </div>
    </Dialog>
  );
};

export default PolicyViewDialog;
