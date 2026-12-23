import { describe, it, expect, beforeEach } from 'vitest';

import { clearOfferDraft, loadOfferDraft, saveOfferDraft } from '../utils/offerDraftStorage';
import {
  buildOfferLetterValues,
  findUnfilledPlaceholders,
  renderModelToHtml,
  renderOfferLetter,
} from '../utils/offerLetterPreview';

import type { LetterTemplate } from '../../letter-management/types/letterTypes';
import type { OfferWizardState } from '../types/offerTypes';

const draftFor = (candidateId: string, position: string): OfferWizardState => ({
  step: 2,
  candidate_id: candidateId,
  details: { position },
  compensation: { salary_components: [] },
  policy_ids: [],
});

describe('offer draft storage', () => {
  beforeEach(() => localStorage.clear());

  it('keeps one draft per candidate, so another candidate never gets it', () => {
    saveOfferDraft(draftFor('cand-a', 'Designer'));
    saveOfferDraft(draftFor('cand-b', 'Engineer'));

    expect(loadOfferDraft('cand-a')?.details.position).toBe('Designer');
    expect(loadOfferDraft('cand-b')?.details.position).toBe('Engineer');
    expect(loadOfferDraft('cand-c')).toBeNull();
    expect(loadOfferDraft('')).toBeNull();
  });

  it('always reopens a draft on the first screen and can be cleared', () => {
    saveOfferDraft(draftFor('cand-a', 'Designer'));
    expect(loadOfferDraft('cand-a')?.step).toBe(1);
    clearOfferDraft('cand-a');
    expect(loadOfferDraft('cand-a')).toBeNull();
  });

  it('migrates the old single-slot draft only to its own candidate', () => {
    localStorage.setItem(
      'offer_wizard_draft',
      JSON.stringify({ state: draftFor('cand-a', 'Designer'), saved_at: Date.now() }),
    );
    expect(loadOfferDraft('cand-b')).toBeNull();
    expect(localStorage.getItem('offer_wizard_draft')).toBeNull();
    expect(loadOfferDraft('cand-a')?.details.position).toBe('Designer');
  });

  it('drops drafts older than a week', () => {
    localStorage.setItem(
      'offer_wizard_draft:cand-a',
      JSON.stringify({ state: draftFor('cand-a', 'Designer'), saved_at: Date.now() - 8 * 864e5 }),
    );
    expect(loadOfferDraft('cand-a')).toBeNull();
  });
});

describe('offer letter preview', () => {
  const template: LetterTemplate = {
    id: 'tpl-1',
    organization_id: 'org-1',
    category_id: 'cat-1',
    name: 'Offer letter',
    description: null,
    heading: 'Offer for {{candidate_name}}',
    paragraphs: ['You join as {{position}} on {{joining_date}}.', 'Your manager is {{manager}}.'],
    bullet_list: ['CTC: {{ctc}}'],
    include_salary_table: true,
    signatory_id: null,
    variables: [],
    version: 1,
    template_status: 'PUBLISHED',
    created_at: '',
    updated_at: '',
  };

  it('fills the variables the server fills, and keeps the rest visible', () => {
    const model = renderOfferLetter(
      template,
      {
        candidateName: 'Asha Verma',
        position: 'Designer',
        ctcAnnual: 1200000,
        joiningDate: '2027-01-04',
        salaryComponents: [{ name: 'Basic', amount: 600000, type: 'fixed' }],
      },
      { name: 'Neha', designation: 'VP People' },
    );

    expect(model.heading).toBe('Offer for Asha Verma');
    expect(model.paragraphs[0]).toContain('You join as Designer on ');
    expect(model.paragraphs[1]).toBe('Your manager is {{manager}}.');
    expect(model.bulletList[0]).toBe('CTC: ₹12,00,000');
    expect(model.salaryTable).toEqual({
      components: [{ component_name: 'Basic', amount: 600000 }],
      total: 1200000,
    });
    expect(
      findUnfilledPlaceholders(
        template,
        buildOfferLetterValues({
          candidateName: 'Asha Verma',
          position: 'Designer',
          ctcAnnual: 1200000,
          joiningDate: '2027-01-04',
        }),
      ),
    ).toEqual(['manager']);
  });

  it('turns the rendered letter into escaped HTML for "Edit text for this offer"', () => {
    const html = renderModelToHtml({
      heading: 'Offer <b>',
      paragraphs: ['Hello & welcome'],
      bulletList: [],
      salaryTable: null,
      signatory: null,
    });
    expect(html).toBe('<h2>Offer &lt;b&gt;</h2><p>Hello &amp; welcome</p>');
  });

  it('keeps mixed block order in the fallback render and the edit HTML', () => {
    const model = renderOfferLetter(
      {
        ...template,
        heading: null,
        blocks: [
          { type: 'paragraph', text: 'Hi {{employee_name}}' },
          { type: 'bullet', text: 'One' },
          { type: 'bullet', text: 'Two' },
          { type: 'paragraph', text: 'Bye' },
        ],
        include_salary_table: false,
      },
      { candidateName: 'Asha' },
      null,
    );
    expect(renderModelToHtml(model)).toBe(
      '<p>Hi Asha</p><ul><li>One</li><li>Two</li></ul><p>Bye</p>',
    );
  });
});
