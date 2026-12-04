import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';

import { leaveRequestApi } from '../api/leaveRequestApi';
import { LEAVE_BALANCES_KEYS } from '../../../hooks/useLeaveBalances';

import type { CreateLeaveRequestPayload } from '../types/leaveRequestTypes';

const extractErrorMessage = (error: unknown, fallback: string): string => {
  const err = error as {
    message?: string;
    data?: { message?: string | string[] };
    response?: { data?: { message?: string | string[] } };
  };
  const nested = err?.data?.message ?? err?.response?.data?.message;
  if (Array.isArray(nested) && nested.length > 0) return nested[0];
  if (typeof nested === 'string' && nested.trim()) return nested;
  if (typeof err?.message === 'string' && err.message.trim()) return err.message;
  return fallback;
};

export const LEAVE_REQUEST_KEYS = {
  all: ['leave-requests'] as const,
  mine: (params?: Record<string, unknown>) => [...LEAVE_REQUEST_KEYS.all, 'mine', params] as const,
};

export const useMyLeaveRequests = (params?: { status?: string; page?: number; limit?: number }) => {
  return useQuery({
    queryKey: LEAVE_REQUEST_KEYS.mine(params),
    queryFn: async () => {
      const response = await leaveRequestApi.listMine(params);
      return {
        items: response.data.data,
        pagination: response.data.pagination,
      };
    },
  });
};

export const useCreateLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateLeaveRequestPayload) => {
      const response = await leaveRequestApi.createDraft(payload);
      return response.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUEST_KEYS.all });
      queryClient.invalidateQueries({ queryKey: LEAVE_BALANCES_KEYS.all });
      toast.success(
        variables.submit === false
          ? 'Leave request draft saved'
          : 'Leave request submitted for approval',
      );
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to create leave request'));
    },
  });
};

export const useSubmitLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await leaveRequestApi.submitDraft(id);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUEST_KEYS.all });
      queryClient.invalidateQueries({ queryKey: LEAVE_BALANCES_KEYS.all });
      toast.success('Leave request submitted for approval');
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to submit leave request'));
    },
  });
};

export const useCancelLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await leaveRequestApi.cancelMine(id, reason);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUEST_KEYS.all });
      queryClient.invalidateQueries({ queryKey: LEAVE_BALANCES_KEYS.all });
      toast.success('Leave request cancelled');
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to cancel leave request'));
    },
  });
};

export const useDeleteLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await leaveRequestApi.deleteMine(id);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUEST_KEYS.all });
      queryClient.invalidateQueries({ queryKey: LEAVE_BALANCES_KEYS.all });
      toast.success('Leave draft deleted');
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Failed to delete leave draft'));
    },
  });
};
