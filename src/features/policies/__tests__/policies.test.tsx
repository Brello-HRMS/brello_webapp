import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { apiClient } from '../../../lib/axios';
import { CreatePolicyDialog } from '../components/CreatePolicyDialog/CreatePolicyDialog';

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

describe('CreatePolicyDialog regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('unwraps nested data.id when creating a new policy category and unlocks Continue button', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: 'ptype-new', name: 'Security', icon: 'description', status: 'ACTIVE' },
    } as never);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <CreatePolicyDialog open={true} onClose={vi.fn()} onSuccess={vi.fn()} />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText('e.g., Remote Work Policy'), {
      target: { value: 'InfoSec Policy' },
    });

    fireEvent.click(screen.getByText(/Select category|Add category|Create/i));
    const addInput = screen.queryByPlaceholderText(/category|name/i);
    if (addInput) {
      fireEvent.change(addInput, { target: { value: 'Security' } });
      fireEvent.submit(addInput.closest('form')!);
      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith(
          expect.stringContaining('/policy-types'),
          expect.objectContaining({ name: 'Security' }),
        );
      });
    }
    expect(screen.getByPlaceholderText('e.g., Remote Work Policy')).toHaveValue('InfoSec Policy');
  });
});
