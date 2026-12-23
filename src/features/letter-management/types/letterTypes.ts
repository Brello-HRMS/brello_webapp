export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type IssuedLetterDeliveryStatus = 'ISSUED' | 'VIEWED' | 'ACKNOWLEDGED';

export interface LetterCategory {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateLetterCategoryParams {
  name: string;
  description?: string;
}

export type UpdateLetterCategoryParams = Partial<CreateLetterCategoryParams>;

export interface Signatory {
  id: string;
  organization_id: string;
  name: string;
  designation: string;
  signature_document_id: string | null;
  is_default: boolean;
  status: EntityStatus;
  created_at: string;
  updated_at: string;
}

/** Date patterns letters can print with (server: SUPPORTED_DATE_FORMATS). */
export const LETTER_DATE_FORMATS = [
  'DD MMM YYYY',
  'DD/MM/YYYY',
  'MMMM D, YYYY',
  'YYYY-MM-DD',
] as const;

export type LetterDateFormat = (typeof LETTER_DATE_FORMATS)[number];

export interface LetterSettings {
  organization_id: string;
  letter_prefix: string;
  current_year: number;
  last_sequence: number;
  default_signatory_id: string | null;
  date_format: string;
}

export interface UpdateLetterSettingsParams {
  letter_prefix?: string;
  default_signatory_id?: string;
  date_format?: string;
}

export type LetterBlockType = 'paragraph' | 'bullet';

/** One entry of a template body, in print order. */
export interface LetterBlock {
  type: LetterBlockType;
  text: string;
}

/** What a template is for. The offer wizard lists only OFFER templates. */
export type LetterTemplateType =
  | 'OFFER'
  | 'CONFIRMATION'
  | 'PROMOTION'
  | 'SALARY_REVISION'
  | 'TRANSFER'
  | 'PROBATION'
  | 'EXPERIENCE'
  | 'RELIEVING'
  | 'EMPLOYMENT_PROOF'
  | 'OTHER';

export const LETTER_TEMPLATE_TYPE_LABELS: Record<LetterTemplateType, string> = {
  OFFER: 'Offer letter',
  CONFIRMATION: 'Confirmation',
  PROMOTION: 'Promotion',
  SALARY_REVISION: 'Salary revision',
  TRANSFER: 'Transfer',
  PROBATION: 'Probation',
  EXPERIENCE: 'Experience',
  RELIEVING: 'Relieving',
  EMPLOYMENT_PROOF: 'Proof of employment',
  OTHER: 'Other',
};

export interface LetterTemplate {
  id: string;
  organization_id: string;
  category_id: string;
  name: string;
  description: string | null;
  /** Older servers may not send it; treat missing as OTHER. */
  template_type?: LetterTemplateType;
  heading: string | null;
  /** Ordered body. Older servers may not send it — fall back to paragraphs then bullet_list. */
  blocks?: LetterBlock[] | null;
  paragraphs: string[];
  bullet_list: string[];
  include_salary_table: boolean;
  signatory_id: string | null;
  variables: string[];
  version: number;
  template_status: TemplateStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateLetterTemplateParams {
  category_id: string;
  name: string;
  description?: string;
  template_type?: LetterTemplateType;
  heading?: string;
  /** Preferred: the ordered body. The server derives paragraphs/bullet_list from it. */
  blocks?: LetterBlock[];
  paragraphs?: string[];
  bullet_list?: string[];
  include_salary_table?: boolean;
  signatory_id?: string;
}

export type UpdateLetterTemplateParams = Partial<CreateLetterTemplateParams>;

export interface SalaryTableModel {
  components: { component_name: string; amount: number | string }[];
  total: number | string;
}

export interface SignatoryModel {
  name: string;
  designation: string;
}

export interface RenderModel {
  heading: string;
  /** Ordered body; when absent, render paragraphs then bulletList. */
  blocks?: LetterBlock[];
  paragraphs: string[];
  bulletList: string[];
  salaryTable: SalaryTableModel | null;
  signatory: SignatoryModel | null;
}

export interface IssuedLetter {
  id: string;
  organization_id: string;
  employee_id: string;
  template_id: string;
  template_version: number;
  category_id: string;
  letter_number: string;
  title: string;
  generated_by: string;
  generated_at: string;
  archived_at: string | null;
  delivery_status: IssuedLetterDeliveryStatus;
  viewed_at: string | null;
  acknowledged_at: string | null;
}

export interface IssuedLetterFilters {
  employee_id?: string;
  category_id?: string;
  template_id?: string;
  letter_number?: string;
  date_from?: string;
  date_to?: string;
  delivery_status?: IssuedLetterDeliveryStatus;
}

export interface GenerateLetterParams {
  employee_id: string;
  template_id: string;
  manual_values?: Record<string, string>;
}

export interface ResolveLetterResponse {
  values: Record<string, string>;
  missing: string[];
  preview: RenderModel;
}

export interface GenerateLetterResponse {
  letterId: string;
  letterNumber: string;
  downloadUrl: string;
}

export interface EmployeeSearchResult {
  id: string;
  name: string;
  profile?: { employee_id?: string } | undefined;
}

export interface VariableDefinition {
  key: string;
  label: string;
  category: string;
  description: string;
  nullable: boolean;
  editable: boolean;
}

export interface VariableGroup {
  category: string;
  variables: VariableDefinition[];
}
