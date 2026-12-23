import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { apiClient } from '../../../lib/axios';
import { CreatePolicyDialog } from '../components/CreatePolicyDialog/CreatePolicyDialog';
import { PolicyAccordionItem } from '../components/PolicyAccordionItem/PolicyAccordionItem';

import type { ReactNode } from 'react';
import type { Policy } from '../types/policyType';

vi.mock('../../../lib/axios', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../ToastFeature/ShowToast', () => ({
  showToast: vi.fn(),
}));

const wrap = (ui: ReactNode) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

const policy: Policy = {
  id: 'p1',
  title: 'Remote work',
  description: 'Working from home',
  type_id: 'ptype-1',
  content: 'Be online 10–4.',
  status: 'ACTIVE',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
};

describe('CreatePolicyDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [{ id: 'ptype-1', name: 'HR', icon: 'users', status: 'ACTIVE' }],
    } as never);
  });

  it('unwraps nested data.id when creating a new category and keeps the typed title', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: 'ptype-new', name: 'Security', icon: 'description', status: 'ACTIVE' },
    } as never);

    wrap(<CreatePolicyDialog open={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText('e.g., Remote Work Policy'), {
      target: { value: 'InfoSec Policy' },
    });

    fireEvent.click(screen.getByText('Select category'));
    fireEvent.click(await screen.findByText('Add category'));
    const addInput = screen.getByPlaceholderText('Type a new category…');
    fireEvent.change(addInput, { target: { value: 'Security' } });
    fireEvent.keyDown(addInput, { key: 'Enter' });

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('/policy-types'),
        expect.objectContaining({ name: 'Security' }),
      );
    });
    expect(screen.getByPlaceholderText('e.g., Remote Work Policy')).toHaveValue('InfoSec Policy');
  });

  it('is a single step with no icon picker', () => {
    wrap(<CreatePolicyDialog open={true} onClose={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.queryByText(/Policy icon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Step 1/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish policy' })).toBeInTheDocument();
  });

  it('opens straight into edit with all fields filled in', async () => {
    const onSuccess = vi.fn();
    wrap(
      <CreatePolicyDialog open={true} policy={policy} onClose={vi.fn()} onSuccess={onSuccess} />,
    );

    expect(screen.getByText('Edit policy')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g., Remote Work Policy')).toHaveValue('Remote work');
    expect(screen.getByPlaceholderText('One or two lines shown in the policy list')).toHaveValue(
      'Working from home',
    );
    expect(await screen.findByText('HR')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Remote work', policyType: 'ptype-1' }),
      ),
    );
  });
});

describe('PolicyAccordionItem', () => {
  it('shows an Inactive badge for deactivated policies', () => {
    render(<PolicyAccordionItem policy={{ ...policy, status: 'INACTIVE' }} onOpen={vi.fn()} />);
    expect(screen.getByText('inactive')).toBeInTheDocument();
  });

  it('is read-only for employees: row click opens, no actions menu', () => {
    const onOpen = vi.fn();
    render(<PolicyAccordionItem policy={policy} onOpen={onOpen} />);

    expect(screen.queryByLabelText(/More actions/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Remote work'));
    expect(onOpen).toHaveBeenCalledWith(policy);
  });

  it('shows the actions menu for admins', () => {
    render(
      <PolicyAccordionItem
        policy={policy}
        onOpen={vi.fn()}
        onEdit={vi.fn()}
        onToggleStatus={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('More actions for Remote work')).toBeInTheDocument();
  });
});
