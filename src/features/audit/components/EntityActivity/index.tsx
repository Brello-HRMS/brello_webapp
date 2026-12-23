import { useState } from 'react';
import { History, Loader2 } from 'lucide-react';

import { useEntityHistory } from '../../hooks/useEntityHistory';
import { AuditActionBadge } from '../AuditActionBadge';
import { AuditDetailDrawer } from '../AuditDetailDrawer';
import { formatDateTime } from '../../../../utils/timeUtils';
import { useModuleAccess } from '../../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../../enum/modules';

import styles from './EntityActivity.module.scss';

import type { AuditLog } from '../../types/audit.types';

interface EntityActivityProps {
  /** Audit entity type as recorded by the API, e.g. "project" or "client". */
  entityType: string;
  entityId?: string;
  title?: string;
  /** How many events to show before "Show all". */
  initialCount?: number;
}

const describe = (log: AuditLog) => {
  if (log.description) return log.description;
  if (log.changed_fields?.length) {
    return `Changed ${log.changed_fields.map((f) => f.replace(/_/g, ' ')).join(', ')}`;
  }
  return log.entity_display_name ?? '';
};

/**
 * "Activity" history for one record (who changed what, when), read from the audit log.
 * Renders nothing for people without audit log access.
 */
export const EntityActivity = ({
  entityType,
  entityId,
  title = 'Activity',
  initialCount = 5,
}: EntityActivityProps) => {
  const { hasViewAccess, isLoading: accessLoading } = useModuleAccess(ModuleCode.AUDIT_LOG);
  const enabled = hasViewAccess && !!entityId;
  const { data, isLoading, isError, refetch } = useEntityHistory(
    enabled ? entityType : undefined,
    enabled ? entityId : undefined,
  );
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<AuditLog | null>(null);

  if (accessLoading || !hasViewAccess || !entityId) return null;

  const events = data ?? [];
  const visible = showAll ? events : events.slice(0, initialCount);

  return (
    <section className={styles.card} aria-label={title}>
      <header className={styles.header}>
        <h3>
          <History size={18} className={styles.icon} />
          {title}
        </h3>
      </header>

      {isLoading ? (
        <div className={styles.state}>
          <Loader2 size={18} className={styles.spin} /> Loading activity…
        </div>
      ) : isError ? (
        <div className={styles.state}>
          Couldn&apos;t load activity.{' '}
          <button type="button" className={styles.link} onClick={() => refetch()}>
            Try again
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className={styles.state}>No changes recorded yet.</div>
      ) : (
        <>
          <ol className={styles.list}>
            {visible.map((log) => (
              <li key={log.id}>
                <button type="button" className={styles.item} onClick={() => setSelected(log)}>
                  <AuditActionBadge action={log.action} />
                  <span className={styles.text}>
                    <span className={styles.actor}>{log.actor_name || log.actor_email}</span>
                    <span className={styles.description}>{describe(log)}</span>
                  </span>
                  <time className={styles.time} dateTime={log.created_at}>
                    {formatDateTime(log.created_at)}
                  </time>
                </button>
              </li>
            ))}
          </ol>
          {events.length > initialCount && (
            <button type="button" className={styles.link} onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show less' : `Show all ${events.length}`}
            </button>
          )}
        </>
      )}

      <AuditDetailDrawer log={selected} onClose={() => setSelected(null)} />
    </section>
  );
};
