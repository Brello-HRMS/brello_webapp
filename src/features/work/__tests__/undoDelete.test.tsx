import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { apiClient } from '../../../lib/axios';
import { workKeys } from '../api/workQueryKeys';
import { restoreTaskAndSync, useDeleteWorkTask } from '../hooks/useWorkTaskMutations';
import { showToast } from '../../ToastFeature/ShowToast';

import type { ReactNode } from 'react';
import type { WorkBoardResponse, WorkTask } from '../types/workTypes';

vi.mock('../../../lib/axios', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({ showToast: vi.fn() }));

const task = { id: 't-1', task_key: 'BRL-1', title: 'Fix login' } as WorkTask;

const setup = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(workKeys.board('p-1'), { tasks: [task] } as unknown as WorkBoardResponse);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { qc, wrapper };
};

const boardTasks = (qc: QueryClient) =>
  qc.getQueryData<WorkBoardResponse>(workKeys.board('p-1'))?.tasks ?? [];

describe('WORK delete with Undo', () => {
  beforeEach(() => vi.clearAllMocks());

  it('deletes at once and offers Undo that restores the task', async () => {
    vi.mocked(apiClient.delete).mockResolvedValue({ data: { deleted: true } } as never);
    const { qc, wrapper } = setup();
    const { result } = renderHook(() => useDeleteWorkTask('p-1', { undoable: true }), {
      wrapper,
    });

    result.current.mutate('t-1');
    await waitFor(() => expect(boardTasks(qc)).toHaveLength(0));
    expect(apiClient.delete).toHaveBeenCalledWith('/work/tasks/t-1');

    const [message, severity, action] = vi.mocked(showToast).mock.calls[0];
    expect(message).toBe('Task deleted');
    expect(severity).toBe('success');
    expect(action?.label).toBe('Undo');

    vi.mocked(apiClient.post).mockResolvedValue({
      data: { restored: true, task, sub_items: [] },
    } as never);
    action?.onClick();
    await waitFor(() => expect(boardTasks(qc).map((t) => t.id)).toEqual(['t-1']));
    expect(apiClient.post).toHaveBeenCalledWith('/work/projects/p-1/tasks/t-1/restore');
  });

  it('reports a failed restore', async () => {
    vi.mocked(apiClient.post).mockRejectedValue({ message: 'Task not found.' });
    const { qc } = setup();
    await restoreTaskAndSync(qc, 'p-1', 't-1');
    expect(showToast).toHaveBeenCalledWith(expect.any(String), 'error');
  });
});
