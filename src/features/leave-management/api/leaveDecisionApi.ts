import { apiClient } from '../../../lib/axios';

/**
 * Undo a just-made approve/reject: the request goes back to Pending and the
 * balance is restored. The server allows this only for the same approver,
 * within 2 minutes, while the period isn't payroll-locked.
 */
export const revertLeaveDecision = async (id: string): Promise<void> => {
  await apiClient.post(`/leave-requests/${id}/revert`);
};
