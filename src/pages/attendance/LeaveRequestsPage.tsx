import React from 'react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { LeaveRequestsListView } from '../../features/leave-management/components/LeaveRequestsListView';
import styles from '../../features/leave-management/styles/LeaveManagement.module.scss';
import { useLeaveRequests } from '../../hooks/useLeaveRequests';
import { LeaveRequestStatus } from '../../types/leaveRequest';

const LeaveRequestsPage: React.FC = () => {
  const { data: pending } = useLeaveRequests({
    status: [LeaveRequestStatus.PENDING],
    page: 1,
    limit: 1,
  });
  const pendingCount = pending?.pagination?.total;

  const subtitle =
    pendingCount === undefined
      ? 'Review and approve leave requests.'
      : pendingCount === 0
        ? 'No requests are waiting for approval.'
        : `${pendingCount} ${pendingCount === 1 ? 'request is' : 'requests are'} waiting for approval.`;

  return (
    <div className={styles.dashboardContainer} style={{ background: 'none', padding: '0' }}>
      <PageHeader title="Leave requests" subtitle={subtitle} />

      <div className={styles.tabContent}>
        <LeaveRequestsListView />
      </div>
    </div>
  );
};

export default LeaveRequestsPage;
