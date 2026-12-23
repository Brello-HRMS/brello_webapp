import { useState } from 'react';
import { ChevronDown, ChevronRight, Clock, Trash2 } from 'lucide-react';

import {
  useDeleteWorkTimeLog,
  useLogWorkTime,
  useWorkTimeLogs,
} from '../../hooks/useWorkTaskDetail';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { getAuthUser } from '../../../../utils/authUtils';
import { formatMinutes, formatShortDate, parseDuration } from '../../utils/workFormat';
import { MemberAvatar } from '../shared/WorkBadges';

import styles from './TaskDrawer.module.scss';

import type { WorkTask } from '../../types/workTypes';

interface TaskTimeTrackingProps {
  projectId: string;
  task: WorkTask;
  canEdit: boolean;
  /** Open the "Log time" form straight away (e.g. when added from "+ Add field") */
  startOpen?: boolean;
}

const QUICK_DURATIONS = ['15m', '30m', '1h', '2h'];

export const TaskTimeTracking = ({
  projectId,
  task,
  canEdit,
  startOpen = false,
}: TaskTimeTrackingProps) => {
  const logTime = useLogWorkTime(task.id, projectId);
  const deleteEntry = useDeleteWorkTimeLog(task.id, projectId);
  const { canDelete } = useWorkPermissions();
  const { memberById } = useWorkBoard(projectId);
  const me = getAuthUser();
  const [showEntries, setShowEntries] = useState(false);
  // Only fetch the entry list once it's been opened
  const entries = useWorkTimeLogs(showEntries ? task.id : null);
  const [isOpen, setIsOpen] = useState(startOpen && canEdit);
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');
  const [billable, setBillable] = useState(true);
  const parsed = parseDuration(duration);

  function handleSubmit() {
    if (!parsed) return;
    logTime.mutate(
      { minutes: parsed, is_billable: billable, note: note.trim() || undefined },
      {
        onSuccess: () => {
          setDuration('');
          setNote('');
          setIsOpen(false);
        },
      },
    );
  }

  return (
    <div className={styles.detailsCard}>
      <div className={styles.timeHeader}>
        <h3 className={styles.detailsTitle}>Time tracking</h3>
        {canEdit && !isOpen && (
          <button type="button" className={styles.textButton} onClick={() => setIsOpen(true)}>
            Log time
          </button>
        )}
      </div>

      <p className={styles.timeTotal}>
        <Clock size={14} aria-hidden />
        <strong>{formatMinutes(task.logged_minutes)}</strong> logged
      </p>

      {task.logged_minutes > 0 && (
        <button
          type="button"
          className={styles.entriesToggle}
          aria-expanded={showEntries}
          onClick={() => setShowEntries((v) => !v)}
        >
          {showEntries ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          {showEntries ? 'Hide entries' : 'Show entries'}
        </button>
      )}

      {showEntries &&
        (entries.isLoading ? (
          <p className={styles.muted}>Loading entries…</p>
        ) : entries.isError ? (
          <p className={styles.fieldError}>Could not load time entries.</p>
        ) : (entries.data ?? []).length === 0 ? (
          <p className={styles.muted}>No entries.</p>
        ) : (
          <ul className={styles.timeEntries}>
            {(entries.data ?? []).map((entry) => {
              const isMine = !!me && entry.user_id === me.id;
              return (
                <li key={entry.id} className={styles.timeEntry}>
                  <MemberAvatar member={memberById.get(entry.user_id)} size="xs" />
                  <div className={styles.timeEntryBody}>
                    <span className={styles.timeEntryLine}>
                      <strong>{formatMinutes(entry.minutes)}</strong>
                      <span>{formatShortDate(entry.logged_date)}</span>
                      {!entry.is_billable && <span>Non-billable</span>}
                    </span>
                    {entry.note && <span className={styles.timeEntryNote}>{entry.note}</span>}
                  </div>
                  {isMine && canDelete && (
                    <button
                      type="button"
                      className={styles.iconButtonSm}
                      onClick={() => deleteEntry.mutate(entry.id)}
                      disabled={deleteEntry.isPending && deleteEntry.variables === entry.id}
                      aria-label={`Remove ${formatMinutes(entry.minutes)} entry`}
                      title="Remove entry"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ))}

      {isOpen && (
        <form
          className={styles.timeForm}
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <div className={styles.quickDurations}>
            {QUICK_DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDuration(d)}
                aria-pressed={duration === d}
              >
                {d}
              </button>
            ))}
          </div>
          <input
            autoFocus
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="e.g. 1h 30m"
            aria-label="Time spent"
            aria-invalid={!!duration && !parsed}
            className={styles.inlineInput}
          />
          {duration && !parsed && (
            <span className={styles.fieldError}>Use a format like 45m, 2h or 1h 30m</span>
          )}
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you work on? (optional)"
            aria-label="Work note"
            className={styles.inlineInput}
          />
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
            />
            Billable
          </label>
          <div className={styles.timeActions}>
            <button type="button" className={styles.textButton} onClick={() => setIsOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primarySmall}
              disabled={!parsed || logTime.isPending}
            >
              {parsed ? `Log ${formatMinutes(parsed)}` : 'Log'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
