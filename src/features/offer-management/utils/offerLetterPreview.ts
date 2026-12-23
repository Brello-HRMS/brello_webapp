import type { LetterTemplate, RenderModel } from '../../letter-management/types/letterTypes';
import type { SalaryComponent } from '../types/offerTypes';

/**
 * Client-side render of an offer letter, used on the wizard's "Review & send"
 * screen. There is no server endpoint that renders a template with a specific
 * offer's values (POST /letter-management/templates/:id/preview only uses
 * sample data), so this mirrors OfferPdfService.buildRenderModel() in
 * brello_server: the same variables, the same `{{key}}` syntax, and the same
 * salary-table / signatory rules. Keep the two in sync.
 */

export interface OfferLetterInput {
  candidateName: string;
  position?: string | null;
  ctcAnnual?: number | null;
  joiningDate?: string | null;
  departmentId?: string | null;
  salaryComponents?: SalaryComponent[];
}

/** Variables the server fills in for offer letters. Anything else is left blank. */
export const OFFER_LETTER_VARIABLES = [
  'candidate_name',
  'position',
  'ctc',
  'joining_date',
  'department',
] as const;

const TOKEN = /\{\{(\w+)\}\}/g;

export const buildOfferLetterValues = (input: OfferLetterInput): Record<string, string> => ({
  candidate_name: input.candidateName,
  position: input.position ?? '',
  ctc: input.ctcAnnual != null ? String(input.ctcAnnual) : '',
  joining_date: input.joiningDate ? new Date(input.joiningDate).toLocaleDateString() : '',
  department: input.departmentId ?? '',
});

/** Placeholders used by the template that offers don't fill (they'd print as blank). */
export const findUnfilledPlaceholders = (template: LetterTemplate): string[] => {
  const used = new Set<string>();
  [template.heading ?? '', ...template.paragraphs, ...template.bullet_list].forEach((text) => {
    for (const match of text.matchAll(TOKEN)) used.add(match[1]);
  });
  return [...used].filter((key) => !(OFFER_LETTER_VARIABLES as readonly string[]).includes(key));
};

/**
 * Substitutes known variables. Unknown ones are kept as `{{key}}` so the
 * review screen can flag them — the sent PDF prints them as blank.
 */
const substitute = (text: string, values: Record<string, string>) =>
  text.replace(TOKEN, (match, key: string) => (key in values ? values[key] : match));

export const renderOfferLetter = (
  template: LetterTemplate,
  input: OfferLetterInput,
  signatory: { name: string; designation: string } | null,
): RenderModel => {
  const values = buildOfferLetterValues(input);
  const components = input.salaryComponents ?? [];
  return {
    heading: template.heading ? substitute(template.heading, values) : '',
    paragraphs: template.paragraphs.map((p) => substitute(p, values)),
    bulletList: template.bullet_list.map((b) => substitute(b, values)),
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

/** Starting point for "Edit text for this offer". */
export const renderModelToHtml = (model: RenderModel): string => {
  const parts: string[] = [];
  if (model.heading) parts.push(`<h2>${escapeHtml(model.heading)}</h2>`);
  model.paragraphs.filter((p) => p.trim()).forEach((p) => parts.push(`<p>${escapeHtml(p)}</p>`));
  if (model.bulletList.length > 0) {
    parts.push(`<ul>${model.bulletList.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
  }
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

/** Offer templates are letter templates in a category whose name mentions "offer". */
export const isOfferCategoryName = (name: string | undefined) => /offer/i.test(name ?? '');
