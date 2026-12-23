import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';

import * as api from '../api/announcementApi';
import { AnnouncementPublishType } from '../types/announcementTypes';

import type { ApiError } from '../../../types/common';
import type {
  AdminAnnouncementQuery,
  CreateAnnouncementPayload,
  EmployeeAnnouncementQuery,
  UpdateAnnouncementPayload,
} from '../types/announcementTypes';

// --- Admin hooks ---

export const useAnnouncements = (params: AdminAnnouncementQuery) => {
  const query = useQuery({
    queryKey: ['announcements', 'admin', params],
    queryFn: () => api.getAnnouncements(params),
  });

  return {
    items: query.data?.items ?? [],
    pagination: query.data?.pagination,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useAnnouncementDetail = (id?: string) => {
  return useQuery({
    queryKey: ['announcements', 'admin', 'detail', id],
    queryFn: () => api.getAnnouncement(id as string),
    enabled: Boolean(id),
  });
};

/** What happened, in words: draft saved, scheduled or published. */
const savedMessage = (data: UpdateAnnouncementPayload) =>
  data.save_as_draft
    ? 'Draft saved'
    : data.publish_type === AnnouncementPublishType.SCHEDULED
      ? 'Announcement scheduled'
      : 'Announcement published';

export const useCreateAnnouncement = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (data: CreateAnnouncementPayload) => api.createAnnouncement(data),
    onSuccess: (_res, data) => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'admin'] });
      toast.success(savedMessage(data));
    },
    onError: (error: ApiError) => {
      toast.error(error?.data?.message || 'Failed to create announcement');
    },
  });

  return { createAnnouncement: mutation.mutateAsync, isCreating: mutation.isPending };
};

export const useUpdateAnnouncement = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAnnouncementPayload }) =>
      api.updateAnnouncement(id, data),
    onSuccess: (_res, { data }) => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'admin'] });
      toast.success(data.save_as_draft === undefined ? 'Announcement saved' : savedMessage(data));
    },
    onError: (error: ApiError) => {
      toast.error(error?.data?.message || 'Failed to update announcement');
    },
  });

  return { updateAnnouncement: mutation.mutateAsync, isUpdating: mutation.isPending };
};

export const useDeleteAnnouncement = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => api.deleteAnnouncement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'admin'] });
      toast.success('Announcement deleted');
    },
    onError: (error: ApiError) => {
      toast.error(error?.data?.message || 'Failed to delete announcement');
    },
  });

  return { deleteAnnouncement: mutation.mutateAsync, isDeleting: mutation.isPending };
};

export const usePublishAnnouncement = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => api.publishAnnouncement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'admin'] });
      toast.success('Announcement published');
    },
    onError: (error: ApiError) => {
      toast.error(error?.data?.message || 'Failed to publish announcement');
    },
  });

  return { publishAnnouncement: mutation.mutateAsync, isPublishing: mutation.isPending };
};

export const useAnnouncementReaders = (id: string, enabled: boolean) => {
  const query = useQuery({
    queryKey: ['announcements', 'admin', id, 'readers'],
    queryFn: () => api.getAnnouncementReaders(id),
    enabled,
  });

  return { readers: query.data ?? [], isLoading: query.isLoading };
};

export const useArchiveAnnouncement = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => api.archiveAnnouncement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'admin'] });
      toast.success('Announcement archived');
    },
    onError: (error: ApiError) => {
      toast.error(error?.data?.message || 'Failed to archive announcement');
    },
  });

  return { archiveAnnouncement: mutation.mutateAsync, isArchiving: mutation.isPending };
};

// --- Employee hooks ---

export const useEmployeeAnnouncements = (params: EmployeeAnnouncementQuery) => {
  const query = useQuery({
    queryKey: ['announcements', 'employee', params],
    queryFn: () => api.getEmployeeAnnouncements(params),
  });

  return {
    items: query.data?.items ?? [],
    pagination: query.data?.pagination,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useMarkAnnouncementRead = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (id: string) => api.markAnnouncementRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements', 'employee'] });
    },
  });

  return { markRead: mutation.mutate };
};
