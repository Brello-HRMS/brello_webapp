import { describe, expect, it } from 'vitest';

import { applicableApprovalChain, sendNeedsApproval } from '../utils/approvalChain';

const chain = [{ role_name: 'Manager' }, { role_name: 'Finance', requires_at_ctc_above: 1000000 }];

describe('approval chain', () => {
  it('applies unconditional entries and those the CTC is above', () => {
    expect(applicableApprovalChain(chain, 1500000).map((c) => c.role_name)).toEqual([
      'Manager',
      'Finance',
    ]);
    expect(applicableApprovalChain(chain, 1000000).map((c) => c.role_name)).toEqual(['Manager']);
    expect(applicableApprovalChain([], 1)).toEqual([]);
  });

  it('needs approval only for a first send of a draft', () => {
    expect(sendNeedsApproval(null, chain, 500000)).toBe(true);
    expect(
      sendNeedsApproval(
        { offer_status: 'DRAFT', sent_at: null, requires_approval: false },
        chain,
        500000,
      ),
    ).toBe(true);
    expect(
      sendNeedsApproval(
        { offer_status: 'APPROVED', sent_at: null, requires_approval: true },
        chain,
        500000,
      ),
    ).toBe(false);
    expect(
      sendNeedsApproval(
        { offer_status: 'DRAFT', sent_at: '2026-01-01', requires_approval: false },
        chain,
        500000,
      ),
    ).toBe(false);
    expect(sendNeedsApproval(null, [], 500000)).toBe(false);
  });
});
