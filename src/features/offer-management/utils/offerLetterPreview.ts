import {
  groupBlocks,
  modelBlocks,
  templateBlocks,
} from '../../letter-management/utils/letterBlocks';

import type { LetterTemplate, RenderModel } from '../../letter-management/types/letterTypes';
import type { SalaryComponent } from '../types/offerTypes';

/**
 * The offer letter shown on the wizard's "Review & send" screen comes from the
 * server (POST /offer-management/offers/preview-letter), which renders it with
 * the same model as the sent PDF. This file only holds:
 *  - a best-effort client render, used when that request fails, and
 *  - renderModelToHtml(), the starting point for "Edit text for this offer".
 * The fallback fills what the browser knows; anything else (department and
 * organisation names, signatory, …) stays as `{{key}}` and is flagged.
 */

export interface OfferLetterInput {
  candidateName: string;
  position?: string | null;
  ctcAnnual?: number | null;
  joiningDate?: string | null;
  salaryComponents?: SalaryComponent[];
}

const TOKEN = /\{\{(\w+)\}\}/g;

const formatINR = (amount: number) =>
  `₹${Math.round(amount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const date = y && m && d ? new Date(y, m - 1, d) : new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** Values the browser can fill on its own (registry keys + the old offer aliases). */
export const buildOfferLetterValues = (input: OfferLetterInput): Record<string, string> => {
  const values: Record<string, string> = {};
  const set = (keys: string[], value: string | null | undefined) => {
    if (value) keys.forEach((k) => (values[k] = value));
  };
  set(['employee_name', 'candidate_name'], input.candidateName);
  set(['designation', 'position'], input.position);
  set(['ctc'], input.ctcAnnual != null ? formatINR(input.ctcAnnual) : null);
  set(['doj', 'joining_date'], input.joiningDate ? formatDate(input.joiningDate) : null);
  set(
    ['today_date'],
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  );
  return values;
};

/** Placeholders the template uses that the client fallback can't fill. */
export const findUnfilledPlaceholders = (
  template: LetterTemplate,
  values: Record<string, string>,
): string[] => {
  const used = new Set<string>();
  [template.heading ?? '', ...templateBlocks(template).map((b) => b.text)].forEach((text) => {
    for (const match of text.matchAll(TOKEN)) used.add(match[1]);
  });
  return [...used].filter((key) => !values[key]);
};

/** Known variables are substituted; unknown ones stay as `{{key}}` so the review screen can flag them. */
const substitute = (text: string, values: Record<string, string>) =>
  text.replace(TOKEN, (match, key: string) => values[key] ?? match);

/** Client-side fallback render, used only when the server preview fails. */
export const renderOfferLetter = (
  template: LetterTemplate,
  input: OfferLetterInput,
  signatory: { name: string; designation: string } | null,
): RenderModel => {
  const values = buildOfferLetterValues(input);
  const components = input.salaryComponents ?? [];
  const blocks = templateBlocks(template).map((b) => ({
    type: b.type,
    text: substitute(b.text, values),
  }));
  return {
    heading: template.heading ? substitute(template.heading, values) : '',
    blocks,
    paragraphs: blocks.filter((b) => b.type === 'paragraph').map((b) => b.text),
    bulletList: blocks.filter((b) => b.type === 'bullet').map((b) => b.text),
    salaryTable:
      template.include_salary_table && components.length > 0
        ? {
            components: components.map((c) => ({ component_name: c.name, amount: c.amount })),
            total: input.ctcAnnual ?? 0,
          }
        : null,
    signatory,
  };
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Starting point for "Edit text for this offer". Keeps the block order. */
export const renderModelToHtml = (model: RenderModel): string => {
  const parts: string[] = [];
  if (model.heading) parts.push(`<h2>${escapeHtml(model.heading)}</h2>`);
  groupBlocks(modelBlocks(model)).forEach((group) => {
    if (group.kind === 'paragraph') {
      if (group.text.trim()) parts.push(`<p>${escapeHtml(group.text)}</p>`);
    } else {
      parts.push(`<ul>${group.items.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
    }
  });
  if (model.salaryTable) {
    parts.push('<p><strong>Salary breakdown (annual)</strong></p>');
    parts.push(
      `<ul>${model.salaryTable.components
        .map(
          (c) =>
            `<li>${escapeHtml(c.component_name)}: ₹${Number(c.amount).toLocaleString('en-IN')}</li>`,
        )
        .join('')}</ul>`,
    );
    parts.push(
      `<p><strong>Total CTC: ₹${Number(model.salaryTable.total).toLocaleString('en-IN')}</strong></p>`,
    );
  }
  if (model.signatory) {
    parts.push(
      `<p><br></p><p>${escapeHtml(model.signatory.name)}<br>${escapeHtml(model.signatory.designation)}</p>`,
    );
  }
  return parts.join('');
};
