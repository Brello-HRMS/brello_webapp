import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { NoDataFound } from '../../components/common/NoDataFound';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { DataTable } from '../../components/common/DataTable';
import {
  correctionColumns,
  leaveColumns,
  offerColumns,
  reimbursementColumns,
  timesheetColumns,
} from '../../features/approvals/columns/approvalColumns';
import { formatDay, formatDayRange, formatMoney } from '../../features/approvals/columns/format';
import {
  ApprovalQueue,
  type ApprovalNoun,
} from '../../features/approvals/components/ApprovalQueue';
import {
  ApprovalTabs,
  type ApprovalTabItem,
} from '../../features/approvals/components/ApprovalTabs';
import {
  pickDefaultTab,
  useApprovalAccess,
  useApprovalQueues,
} from '../../features/approvals/hooks/useApprovalQueues';
import {
  APPROVAL_TABS,
  isApprovalTab,
  panelId,
  tabId,
  type ApprovalTabKey,
} from '../../features/approvals/types';
import { RequestDetailsModal } from '../../features/leave-management/components/RequestDetailsModal';
import { EditReimbursementDrawer } from '../../features/reimbursement/components/EditReimbursementDrawer/EditReimbursementDrawer';

import styles from './ApprovalsPage.module.scss';

import type { LeaveRequestItem } from '../../types/leaveRequest';
import type { AdminTimesheetEntry } from '../../features/project/types/timesheetType';
import type { Reimbursement } from '../../features/reimbursement/types/reimbursementTypes';
import type { AdminCorrectionRequest, OfferApprovalRow } from '../../features/approvals/types';

const TAB_META: Record<ApprovalTabKey, { label: string; noun: ApprovalNoun }> = {
  leave: { label: 'Leave', noun: { one: 'leave request', many: 'leave requests' } },
  corrections: {
    label: 'Attendance corrections',
    noun: { one: 'correction', many: 'attendance corrections' },
  },
  reimbursements: {
    label: 'Reimbursements',
    noun: { one: 'claim', many: 'reimbursement claims' },
  },
  timesheets: { label: 'Timesheets', noun: { one: 'timesheet entry', many: 'timesheet entries' } },
  offers: { label: 'Offers', noun: { one: 'offer', many: 'offers' } },
};

const describeLeave = (r: LeaveRequestItem) =>
  `${r.employee_name} · ${r.leave_type_name}, ${formatDayRange(r.from_date, r.to_date)}`;
const describeCorrection = (r: AdminCorrectionRequest) =>
  `${r.employee_name || 'Employee'} · ${formatDay(r.attendance_date ?? r.auto_checkout_at)}`;
const describeReimbursement = (r: Reimbursement) =>
  `${r.employee?.name ?? 'Employee'} · ${r.title}, ${formatMoney(r.amount, r.currency || 'INR')}`;
const describeTimesheet = (r: AdminTimesheetEntry) =>
  `${r.employee_name} · ${r.project_name}, ${formatDay(r.entry_date)}`;
const describeOffer = (r: OfferApprovalRow) => {
  const c = r.offer.candidate;
  const name = c ? `${c.first_name} ${c.last_name ?? ''}`.trim() : 'Candidate';
  return r.offer.position ? `${name} · ${r.offer.position}` : name;
};

const ApprovalsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { access, isLoading: isAccessLoading } = useApprovalAccess();
  const queues = useApprovalQueues(access);

  const [leaveDetailsId, setLeaveDetailsId] = useState<string | null>(null);
  const [reimbursementDetails, setReimbursementDetails] = useState<Reimbursement | null>(null);

  const tabs: ApprovalTabItem[] = useMemo(
    () =>
      APPROVAL_TABS.filter((key) => access[key]).map((key) => ({
        key,
        label: TAB_META[key].label,
        count: queues[key].total,
        isLoading: queues[key].isLoading,
      })),
    [access, queues],
  );

  const requested = searchParams.get('tab');
  const counts = Object.fromEntries(tabs.map((t) => [t.key, t.count]));
  const activeTab: ApprovalTabKey | null =
    isApprovalTab(requested) && access[requested]
      ? requested
      : pickDefaultTab(APPROVAL_TABS, access, counts);

  const totalPending = tabs.reduce((sum, t) => sum + t.count, 0);
  const anyLoading = tabs.some((t) => t.isLoading);

  const selectTab = (tab: ApprovalTabKey) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
  };

  const subtitle =
    isAccessLoading || anyLoading
      ? 'Requests waiting for your decision'
      : totalPending > 0
        ? `${totalPending} ${totalPending === 1 ? 'request is' : 'requests are'} waiting for your decision`
        : "You're all caught up";

  const renderPanel = (tab: ApprovalTabKey) => {
    const { noun } = TAB_META[tab];
    switch (tab) {
      case 'leave':
        return (
          <ApprovalQueue
            tab="leave"
            queue={queues.leave}
            columns={leaveColumns}
            noun={noun}
            describe={describeLeave}
            onOpen={(r) => setLeaveDetailsId(r.id)}
          />
        );
      case 'corrections':
        return (
          <ApprovalQueue
            tab="corrections"
            queue={queues.corrections}
            columns={correctionColumns}
            noun={noun}
            describe={describeCorrection}
          />
        );
      case 'reimbursements':
        return (
          <ApprovalQueue
            tab="reimbursements"
            queue={queues.reimbursements}
            columns={reimbursementColumns}
            noun={noun}
            describe={describeReimbursement}
            onOpen={setReimbursementDetails}
          />
        );
      case 'timesheets':
        return (
          <ApprovalQueue
            tab="timesheets"
            queue={queues.timesheets}
            columns={timesheetColumns}
            noun={noun}
            describe={describeTimesheet}
          />
        );
      case 'offers':
        return (
          <ApprovalQueue
            tab="offers"
            queue={queues.offers}
            columns={offerColumns}
            noun={noun}
            describe={describeOffer}
            onOpen={(r) => navigate(`/offer-management/offers/${r.offer.id}`)}
          />
        );
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Approvals" subtitle={subtitle} />

      {isAccessLoading ? (
        <DataTable columns={[]} data={[]} isLoading />
      ) : !activeTab ? (
        <NoDataFound
          title="Nothing to approve"
          description="You don't have permission to approve requests in any module. Ask an admin if you think this is wrong."
        />
      ) : (
        <>
          <ApprovalTabs tabs={tabs} active={activeTab} onChange={selectTab} />
          <div
            role="tabpanel"
            id={panelId(activeTab)}
            aria-labelledby={tabId(activeTab)}
            className={styles.panel}
          >
            {/* key resets selection and the reject dialog when switching tabs */}
            <div key={activeTab}>{renderPanel(activeTab)}</div>
          </div>
        </>
      )}

      <RequestDetailsModal
        key={leaveDetailsId ?? 'none'}
        isOpen={!!leaveDetailsId}
        requestId={leaveDetailsId}
        onClose={() => setLeaveDetailsId(null)}
      />
      <EditReimbursementDrawer
        reimbursement={reimbursementDetails}
        onClose={() => setReimbursementDetails(null)}
      />
    </div>
  );
};

export default ApprovalsPage;
