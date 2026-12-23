import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

import type { ApiResponse, PaginatedResponse } from '../../../types/common';
import type {
  Offer,
  OfferTimeline,
  OfferVersion,
  CreateOfferParams,
  UpdateOfferParams,
  SendOfferParams,
  WithdrawOfferParams,
  ExtendExpiryParams,
  OfferFilters,
  OfferAnalytics,
  OfferAnalyticsQuery,
  OfferSettings,
  PreviewOfferLetterParams,
  UpdateOfferSettingsParams,
  OfferApprovalStep,
} from '../types/offerTypes';
import type { RenderModel } from '../../letter-management/types/letterTypes';

/** The letter as the PDF would print it, plus placeholders that came out blank. */
export interface OfferLetterPreviewResponse extends Omit<RenderModel, 'heading'> {
  heading: string | null;
  values: Record<string, string>;
  missing: string[];
}

const BASE = `${envVars.BRELLO_BASE_API}/offer-management/offers`;
const SETTINGS_BASE = `${envVars.BRELLO_BASE_API}/offer-management/settings`;
const ANALYTICS_BASE = `${envVars.BRELLO_BASE_API}/offer-management/analytics`;

// ── Offers ───────────────────────────────────────────────────────────────────

export const getOffers = (filters?: OfferFilters): Promise<ApiResponse<PaginatedResponse<Offer>>> =>
  apiClient.get(BASE, { params: filters });

export const getOffer = (id: string): Promise<ApiResponse<Offer>> => apiClient.get(`${BASE}/${id}`);

export const createOffer = (params: CreateOfferParams): Promise<ApiResponse<Offer>> =>
  apiClient.post(BASE, params);

export const updateOffer = (id: string, params: UpdateOfferParams): Promise<ApiResponse<Offer>> =>
  apiClient.patch(`${BASE}/${id}`, params);

export const sendOffer = (id: string, params?: SendOfferParams): Promise<ApiResponse<Offer>> =>
  apiClient.post(`${BASE}/${id}/send`, params);

export const withdrawOffer = (
  id: string,
  params: WithdrawOfferParams,
): Promise<ApiResponse<Offer>> => apiClient.post(`${BASE}/${id}/withdraw`, params);

export const extendOfferExpiry = (
  id: string,
  params: ExtendExpiryParams,
): Promise<ApiResponse<Offer>> => apiClient.post(`${BASE}/${id}/extend-expiry`, params);

export const syncOffer = (id: string): Promise<ApiResponse<{ userId: string }>> =>
  apiClient.post(`${BASE}/${id}/sync`);

export const linkEmployeeToOffer = (
  id: string,
  employeeId: string,
): Promise<ApiResponse<{ userId: string }>> =>
  apiClient.post(`${BASE}/${id}/link-employee`, { employee_id: employeeId });

/** Unsaved wizard draft → rendered letter (same model as the sent PDF). */
export const previewDraftOfferLetter = (
  params: PreviewOfferLetterParams,
): Promise<ApiResponse<OfferLetterPreviewResponse>> =>
  apiClient.post(`${BASE}/preview-letter`, params);

/** Saved offer (optionally with unsaved overrides) → rendered letter. */
export const previewOfferLetter = (
  id: string,
  params: PreviewOfferLetterParams = {},
): Promise<ApiResponse<OfferLetterPreviewResponse>> =>
  apiClient.post(`${BASE}/${id}/preview-letter`, params);

export const getOfferTimeline = (id: string): Promise<ApiResponse<OfferTimeline[]>> =>
  apiClient.get(`${BASE}/${id}/timeline`);

export const getOfferVersions = (id: string): Promise<ApiResponse<OfferVersion[]>> =>
  apiClient.get(`${BASE}/${id}/versions`);

// ── Approval ─────────────────────────────────────────────────────────────────

export const getApprovalSteps = (offerId: string): Promise<ApiResponse<OfferApprovalStep[]>> =>
  apiClient.get(`${BASE}/${offerId}/approval/steps`);

export const submitForApproval = (offerId: string) =>
  apiClient.post(`${BASE}/${offerId}/approval/submit`);

export const approveOfferStep = (offerId: string, comment?: string) =>
  apiClient.post(`${BASE}/${offerId}/approval/approve`, { comment });

export const rejectOfferStep = (offerId: string, comment: string) =>
  apiClient.post(`${BASE}/${offerId}/approval/reject`, { comment });

export const getPendingApprovals = (): Promise<
  ApiResponse<{ step: OfferApprovalStep; offer: Offer }[]>
> => apiClient.get(`${BASE}/approvals/pending`);

// ── Settings ─────────────────────────────────────────────────────────────────

export const getOfferSettings = (): Promise<ApiResponse<OfferSettings>> =>
  apiClient.get(SETTINGS_BASE);

export const updateOfferSettings = (
  params: UpdateOfferSettingsParams,
): Promise<ApiResponse<OfferSettings>> => apiClient.patch(SETTINGS_BASE, params);

// ── Analytics ─────────────────────────────────────────────────────────────────

export const getOfferAnalytics = (
  query?: OfferAnalyticsQuery,
): Promise<ApiResponse<OfferAnalytics>> => apiClient.get(ANALYTICS_BASE, { params: query });
