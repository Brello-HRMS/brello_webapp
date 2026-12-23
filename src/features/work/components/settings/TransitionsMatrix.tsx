import { useState } from 'react';

import { useUpdateWorkStatus } from '../../hooks/useWorkProjectResources';
import { StatusPill } from '../shared/WorkBadges';

import styles from './Settings.module.scss';

import type { WorkWorkflowStatus } from '../../types/workTypes';

interface TransitionsMatrixProps {
  projectId: string;
  statuses: WorkWorkflowStatus[];
  canEdit: boolean;
}

/** Row = "from" status, column = "to" status. Empty list on the server = any move allowed. */
export const TransitionsMatrix = ({ projectId, statuses, canEdit }: TransitionsMatrixProps) => {
  const updateStatus = useUpdateWorkStatus(projectId);
  // Unsaved edits per "from" status id
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});

  const savedTargets = (status: WorkWorkflowStatus): string[] =>
    status.allowed_next_status_ids?.length
      ? status.allowed_next_status_ids
      : statuses.filter((s) => s.id !== status.id).map((s) => s.id);

  const targetsFor = (status: WorkWorkflowStatus) => drafts[status.id] ?? savedTargets(status);

  function toggle(from: WorkWorkflowStatus, toId: string) {
    const current = targetsFor(from);
    const next = current.includes(toId) ? current.filter((id) => id !== toId) : [...current, toId];
    setDrafts((d) => ({ ...d, [from.id]: next }));
  }

  function save(from: WorkWorkflowStatus) {
    const targets = drafts[from.id];
    if (!targets) return;
    const others = statuses.filter((s) => s.id !== from.id).map((s) => s.id);
    // Allowing every other status is stored as "no restriction"
    const allowsAll = others.every((id) => targets.includes(id));
    updateStatus.mutate(
      {
        statusId: from.id,
        payload: {
          allowed_next_status_ids: allowsAll ? [] : targets.filter((id) => others.includes(id)),
        },
      },
      {
        onSuccess: () =>
          setDrafts((d) => {
            const rest = { ...d };
            delete rest[from.id];
            return rest;
          }),
      },
    );
  }

  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>Allowed transitions</h3>
      <p className={styles.sectionHint}>
        Choose where a task can move from each status. When every box in a row is ticked, moves from
        that status are unrestricted. Blocked moves are rejected on the board with a message.
      </p>

      <div className={styles.tableWrap}>
        <table className={styles.matrix}>
          <thead>
            <tr>
              <th scope="col">From ↓ / To →</th>
              {statuses.map((s) => (
                <th key={s.id} scope="col" className={styles.matrixHead}>
                  <span
                    className={styles.matrixDot}
                    style={{ backgroundColor: s.color }}
                    aria-hidden
                  />
                  {s.name}
                </th>
              ))}
              <th aria-label="Save" />
            </tr>
          </thead>
          <tbody>
            {statuses.map((from) => {
              const targets = targetsFor(from);
              const dirty = !!drafts[from.id];
              const restricted = !!from.allowed_next_status_ids?.length;
              return (
                <tr key={from.id}>
                  <th scope="row" className={styles.matrixRowHead}>
                    <StatusPill status={from} />
                    {!restricted && !dirty && <span className={styles.muted}>Any</span>}
                  </th>
                  {statuses.map((to) => (
                    <td key={to.id} className={styles.centerCell}>
                      {to.id === from.id ? (
                        <span className={styles.muted} aria-hidden>
                          —
                        </span>
                      ) : (
                        <input
                          type="checkbox"
                          className={styles.checkbox}
                          checked={targets.includes(to.id)}
                          disabled={!canEdit}
                          onChange={() => toggle(from, to.id)}
                          aria-label={`Allow ${from.name} to ${to.name}`}
                        />
                      )}
                    </td>
                  ))}
                  <td className={styles.actionsCell}>
                    {dirty && (
                      <>
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={() =>
                            setDrafts((d) => {
                              const rest = { ...d };
                              delete rest[from.id];
                              return rest;
                            })
                          }
                        >
                          Reset
                        </button>
                        <button
                          type="button"
                          className={styles.primaryButtonSm}
                          disabled={updateStatus.isPending}
                          onClick={() => save(from)}
                        >
                          Save
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
