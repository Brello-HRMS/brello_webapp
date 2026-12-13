import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

export interface AssistantPendingAction {
  actionId: string;
  actionType: string;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface AssistantChatResponse {
  conversationId: string;
  reply: string;
  pendingAction: AssistantPendingAction | null;
}

const BASE = `${envVars.BRELLO_BASE_API}/assistant`;

export const sendAssistantMessage = async (
  message: string,
  conversationId?: string,
): Promise<AssistantChatResponse> => {
  const res = await apiClient.post(`${BASE}/chat`, {
    message,
    ...(conversationId ? { conversationId } : {}),
  });
  return res.data?.data ?? res.data;
};

export const confirmAssistantAction = async (actionId: string) => {
  const res = await apiClient.post(`${BASE}/confirm/${actionId}`, {});
  return res.data?.data ?? res.data;
};

export const cancelAssistantAction = async (actionId: string) => {
  const res = await apiClient.post(`${BASE}/cancel/${actionId}`, {});
  return res.data?.data ?? res.data;
};
