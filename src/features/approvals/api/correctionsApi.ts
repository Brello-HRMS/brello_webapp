import { apiClient } from '../../../lib/axios';

import type { AdminCorrectionList, AdminCorrectionRequest, CorrectionStatus } from '../types';

const BASE = '/attendance/admin/correction-requests';

type Envelope<T> = { data: T };

export interface CorrectionListParams {
  approval_status?: CorrectionStatus;
  page?: number;
  limit?: number;
}

export const getAdminCorrectionRequests = async (
  params?: CorrectionListParams,
): Promise<AdminCorrectionList> => {
  const res = (await apiClient.get(BASE, { params })) as Envelope<AdminCorrectionList>;
  return res.data;
};

export const approveCorrectionRequest = async (id: string): Promise<AdminCorrectionRequest> => {
  const res = (await apiClient.post(`${BASE}/${id}/approve`)) as Envelope<AdminCorrectionRequest>;
  return res.data;
};

export const rejectCorrectionRequest = async (
  id: string,
  reviewerNotes?: string,
): Promise<AdminCorrectionRequest> => {
  const res = (await apiClient.post(`${BASE}/${id}/reject`, {
    reviewer_notes: reviewerNotes || undefined,
  })) as Envelope<AdminCorrectionRequest>;
  return res.data;
};
