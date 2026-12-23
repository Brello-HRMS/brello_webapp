import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { apiClient } from '../../../lib/axios';
import { bulkApproveTimesheetEntries, bulkRejectTimesheetEntries } from '../api/timesheet';
import { TimesheetEntryModal } from '../../../pages/project/timesheet/components/TimesheetEntryModal';

vi.mock('../../../lib/axios', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock('../../../features/ToastFeature/ShowToast', () => ({ showToast: vi.fn() }));

const projects = [{ id: 'p-1', name: 'Core App', color: '#8300ff' }];

describe('Timesheet hours-only entries', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves typed hours as hours, without inventing start and end times', async () => {
    const onSave = vi.fn();
    render(<TimesheetEntryModal isOpen onClose={vi.fn()} onSave={onSave} projects={projects} />);

    fireEvent.change(screen.getByPlaceholderText('e.g. 2.5 or 2:30'), {
      target: { value: '2:30' },
    });
    fireEvent.change(screen.getByPlaceholderText('What did you work on?'), {
      target: { value: 'Code review' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const saved = onSave.mock.calls[0][0];
    expect(saved.hours).toBe(2.5);
    expect(saved.startTime).toBeUndefined();
    expect(saved.endTime).toBeUndefined();
    expect(saved.projectId).toBe('p-1');
  });

  it('opens a timed entry with its times and an hours-only entry with hours', () => {
    const base = {
      id: 'e-1',
      projectId: 'p-1',
      projectName: 'Core App',
      date: '2026-12-23',
      hours: 1.5,
      description: 'Standup',
      status: 'DRAFT',
    };
    const { rerender } = render(
      <TimesheetEntryModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        projects={projects}
        entry={{ ...base, startTime: '', endTime: '' }}
      />,
    );
    expect(screen.getByPlaceholderText('e.g. 2.5 or 2:30')).toHaveValue('1.5');

    rerender(
      <TimesheetEntryModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        projects={projects}
        entry={{ ...base, id: 'e-2', startTime: '09:00', endTime: '10:30' }}
      />,
    );
    expect(screen.queryByPlaceholderText('e.g. 2.5 or 2:30')).not.toBeInTheDocument();
    expect(screen.getByText('Just enter hours')).toBeInTheDocument();
  });
});

describe('Timesheet bulk review API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('approves and rejects many entries in one request each', async () => {
    const result = { action: 'approve', succeeded: 2, failed: 0, results: [] };
    vi.mocked(apiClient.post).mockResolvedValue({ success: true, data: result } as never);

    await expect(bulkApproveTimesheetEntries(['a', 'b'])).resolves.toEqual(result);
    expect(apiClient.post).toHaveBeenCalledWith(
      expect.stringContaining('/timesheet/bulk-approve'),
      { ids: ['a', 'b'] },
    );

    await bulkRejectTimesheetEntries(['a'], 'Missing detail');
    expect(apiClient.post).toHaveBeenCalledWith(expect.stringContaining('/timesheet/bulk-reject'), {
      ids: ['a'],
      reason: 'Missing detail',
    });
  });
});
