import { useMemo, useState } from 'react';
import { Inbox, Plus } from 'lucide-react';

import { AlertModal } from '../../../../components/common/AlertModal/AlertModal';
import { Button } from '../../../../components/ui/Button/Button';
import { showToast } from '../../../ToastFeature/ShowToast';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { useWorkPermissions } from '../../hooks/useWorkPermissions';
import { useDeleteWorkTask, useUpdateWorkTask } from '../../hooks/useWorkTaskMutations';
import { useWorkProjectContext } from '../layout/workOutletContext';
import { WorkEmptyState, WorkErrorState, WorkSkeleton } from '../shared/WorkStates';

import { CopyIntakeUrlButton, EmailIntakePanel } from './EmailIntakePanel';
import { TriageList } from './TriageList';
import { TriagePreview, type AcceptValues } from './TriagePreview';
import { defaultAcceptStatusId, intakeUrlFor } from './triageUtils';
import styles from './Triage.module.scss';

type DeclineTarget = { ids: string[] } | null;

export const TriageView = () => {
  const { projectId, openTask, openCreate } = useWorkProjectContext();
  const { board, statuses, memberById, topLevelTasks, isLoading, isError, refetch } =
    useWorkBoard(projectId);
  const { canCreate, canEdit, canDelete } = useWorkPermissions();
  const updateTask = useUpdateWorkTask(projectId);
  const deleteTask = useDeleteWorkTask(projectId);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [declineTarget, setDeclineTarget] = useState<DeclineTarget>(null);
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  // Newest requests first
  const items = useMemo(
    () =>
      topLevelTasks
        .filter((t) => t.is_triage)
        .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '')),
    [topLevelTasks],
  );

  const selected = items.find((t) => t.id === selectedId) ?? items[0] ?? null;
  const visibleChecked = new Set([...checkedIds].filter((id) => items.some((t) => t.id === id)));

  function selectNextAfter(ids: string[]) {
    const remaining = items.filter((t) => !ids.includes(t.id));
    setSelectedId(remaining[0]?.id ?? null);
    setCheckedIds((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
  }

  function handleAccept(taskId: string, values: AcceptValues) {
    updateTask.mutate(
      { taskId, payload: { is_triage: false, ...values } },
      {
        onSuccess: () => {
          showToast('Accepted into the project', 'success');
          selectNextAfter([taskId]);
        },
      },
    );
  }

  async function handleBulkAccept() {
    const statusId = defaultAcceptStatusId(statuses);
    if (!statusId) return;
    const ids = [...visibleChecked];
    setIsBulkWorking(true);
    const results = await Promise.allSettled(
      ids.map((taskId) =>
        updateTask.mutateAsync({ taskId, payload: { is_triage: false, status_id: statusId } }),
      ),
    );
    setIsBulkWorking(false);
    const accepted = results.filter((r) => r.status === 'fulfilled').length;
    if (accepted)
      showToast(`${accepted} ${accepted === 1 ? 'request' : 'requests'} accepted`, 'success');
    selectNextAfter(ids.filter((_, i) => results[i].status === 'fulfilled'));
  }

  async function handleConfirmDecline() {
    if (!declineTarget) return;
    const ids = declineTarget.ids;
    setIsBulkWorking(true);
    const results = await Promise.allSettled(ids.map((id) => deleteTask.mutateAsync(id)));
    setIsBulkWorking(false);
    setDeclineTarget(null);
    selectNextAfter(ids.filter((_, i) => results[i].status === 'fulfilled'));
  }

  const intakeUrl = intakeUrlFor(board?.project.inbound_email_token ?? null);

  if (isLoading) return <WorkSkeleton rows={6} />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        <div>
          <h2 className={styles.heading}>Inbox</h2>
          <p className={styles.subheading}>
            {items.length === 0
              ? 'Requests waiting for review appear here.'
              : `${items.length} ${items.length === 1 ? 'request' : 'requests'} waiting for review`}
          </p>
        </div>
        <div className={styles.toolbarActions}>
          {visibleChecked.size > 0 && (
            <>
              {canDelete && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isBulkWorking}
                  onClick={() => setDeclineTarget({ ids: [...visibleChecked] })}
                >
                  Decline {visibleChecked.size}
                </Button>
              )}
              {canEdit && (
                <Button size="sm" isLoading={isBulkWorking} onClick={() => void handleBulkAccept()}>
                  Accept {visibleChecked.size}
                </Button>
              )}
            </>
          )}
          {canCreate && (
            <Button variant="outline" size="sm" onClick={() => openCreate({ is_triage: true })}>
              <Plus size={15} aria-hidden className={styles.btnIcon} />
              New request
            </Button>
          )}
        </div>
      </div>

      {items.length > 0 && <EmailIntakePanel token={board.project.inbound_email_token} />}

      {items.length === 0 ? (
        <WorkEmptyState
          icon={<Inbox size={32} />}
          title="Nothing waiting for review"
          description={
            intakeUrl
              ? 'Requests from people outside the project land here for you to accept or decline. Point your mail provider’s inbound webhook at this project’s intake address and each email becomes a request.'
              : 'Requests from people outside the project land here for you to accept or decline.'
          }
          action={
            intakeUrl ? (
              <div className={styles.emptyIntake}>
                <code className={styles.url}>{intakeUrl}</code>
                <CopyIntakeUrlButton url={intakeUrl} label="Copy address" />
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.panes}>
          <TriageList
            tasks={items}
            selectedId={selected?.id ?? null}
            checkedIds={visibleChecked}
            memberById={memberById}
            selectable={canEdit || canDelete}
            onSelect={setSelectedId}
            onToggleCheck={(id) =>
              setCheckedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleAll={() =>
              setCheckedIds(
                visibleChecked.size === items.length ? new Set() : new Set(items.map((t) => t.id)),
              )
            }
          />
          {selected && (
            <TriagePreview
              key={selected.id}
              task={selected}
              statuses={statuses}
              teamMembers={board.teamMembers}
              memberById={memberById}
              canEdit={canEdit}
              canDelete={canDelete}
              isAccepting={updateTask.isPending && !isBulkWorking}
              onAccept={(values) => handleAccept(selected.id, values)}
              onDecline={() => setDeclineTarget({ ids: [selected.id] })}
              onOpen={() => openTask(selected.id)}
            />
          )}
        </div>
      )}

      <AlertModal
        isOpen={!!declineTarget}
        onClose={() => setDeclineTarget(null)}
        title={
          declineTarget && declineTarget.ids.length > 1
            ? `Decline ${declineTarget.ids.length} requests?`
            : 'Decline this request?'
        }
        alertMessage="Declined requests are deleted from the project."
        description="The requester is not notified. Accept the request instead if the work should be tracked."
        actionLabel="Decline"
        actionVariant="danger"
        cancelLabel="Cancel"
        isActionLoading={isBulkWorking}
        onAction={() => void handleConfirmDecline()}
      />
    </div>
  );
};

export default TriageView;
