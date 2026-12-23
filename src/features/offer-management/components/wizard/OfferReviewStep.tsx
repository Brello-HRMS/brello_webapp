import { useMemo, useState } from 'react';
import { AlertTriangle, Pencil, RotateCcw } from 'lucide-react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

import { Button } from '../../../../components/common';
import { Loader } from '../../../../components/common/Loader/Loader';
import { useLetterTemplate } from '../../../letter-management/hooks/useLetterTemplates';
import { useSignatories } from '../../../letter-management/hooks/useSignatories';
import { useOfferSettings } from '../../hooks/useOffers';
import {
  findUnfilledPlaceholders,
  renderModelToHtml,
  renderOfferLetter,
} from '../../utils/offerLetterPreview';
import { OfferLetterPreview } from '../OfferLetterPreview/OfferLetterPreview';

import styles from './OfferWizard.module.scss';

import type { OfferCandidate, OfferWizardState } from '../../types/offerTypes';

const formatINR = (amount: number) => `₹${Math.round(amount).toLocaleString('en-IN')}`;

const EMPLOYMENT_LABELS: Record<string, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  CONSULTANT: 'Consultant',
};

interface Props {
  wizardState: OfferWizardState;
  candidate: OfferCandidate | null;
  onEditDetails: () => void;
  /** `undefined` goes back to the template text. */
  onHtmlChange: (html: string | undefined) => void;
}

export const OfferReviewStep = ({ wizardState, candidate, onEditDetails, onHtmlChange }: Props) => {
  const { details, compensation, template_id: templateId, custom_letter_html } = wizardState;
  const [isEditingText, setIsEditingText] = useState(false);

  const { data: templateRes, isLoading: isLoadingTemplate } = useLetterTemplate(templateId ?? '');
  const template = templateRes?.data;
  const { data: settingsRes } = useOfferSettings();
  const { data: signatoriesRes } = useSignatories();

  const candidateName = candidate ? `${candidate.first_name} ${candidate.last_name}` : '';

  const model = useMemo(() => {
    if (!template) return null;
    const signatoryId = template.signatory_id ?? settingsRes?.data?.default_signatory_id;
    const signatory = (signatoriesRes?.data ?? []).find((s) => s.id === signatoryId);
    return renderOfferLetter(
      template,
      {
        candidateName,
        position: details.position,
        ctcAnnual: compensation.ctc_annual,
        joiningDate: details.joining_date,
        departmentId: details.department_id,
        salaryComponents: compensation.salary_components,
      },
      signatory ? { name: signatory.name, designation: signatory.designation } : null,
    );
  }, [template, settingsRes, signatoriesRes, candidateName, details, compensation]);

  const unfilled = useMemo(() => (template ? findUnfilledPlaceholders(template) : []), [template]);
  const hasCustomText = !!custom_letter_html;

  const startEditing = () => {
    if (!hasCustomText && model) onHtmlChange(renderModelToHtml(model));
    setIsEditingText(true);
  };

  const revertToTemplate = () => {
    onHtmlChange(undefined);
    setIsEditingText(false);
  };

  const components = compensation.salary_components ?? [];

  return (
    <div className={styles.review}>
      {/* ── Key facts ─────────────────────────────────────────── */}
      <section className={styles.summaryCard} aria-label="Offer summary">
        <div className={styles.summaryHeader}>
          <div>
            <div className={styles.candidateName}>{candidateName || '—'}</div>
            {candidate?.email && <div className={styles.muted}>{candidate.email}</div>}
          </div>
          <button type="button" className={styles.linkButton} onClick={onEditDetails}>
            <Pencil size={14} /> Edit details
          </button>
        </div>
        <dl className={styles.facts}>
          <Fact label="Position" value={details.position} />
          <Fact
            label="Employment type"
            value={details.employment_type ? EMPLOYMENT_LABELS[details.employment_type] : null}
          />
          <Fact
            label="Joining date"
            value={
              details.joining_date ? new Date(details.joining_date).toLocaleDateString() : null
            }
          />
          <Fact
            label="Annual CTC"
            value={compensation.ctc_annual ? formatINR(compensation.ctc_annual) : null}
          />
          {compensation.monthly_take_home ? (
            <Fact label="Monthly take-home" value={formatINR(compensation.monthly_take_home)} />
          ) : null}
        </dl>
        {components.length > 0 ? (
          <details className={styles.breakdown}>
            <summary>Salary breakdown ({components.length} components)</summary>
            <table className={styles.breakdownTable}>
              <thead>
                <tr>
                  <th>Component</th>
                  <th className={styles.right}>Monthly</th>
                  <th className={styles.right}>Annual</th>
                </tr>
              </thead>
              <tbody>
                {components.map((c) => (
                  <tr key={c.name}>
                    <td>{c.name}</td>
                    <td className={styles.right}>{formatINR(c.amount / 12)}</td>
                    <td className={styles.right}>{formatINR(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ) : (
          <p className={styles.fieldHint}>
            No salary breakdown — choose a salary structure under “More options” to add one.
          </p>
        )}
      </section>

      {/* ── The letter ───────────────────────────────────────── */}
      <section className={styles.letterSection}>
        <div className={styles.letterHeader}>
          <h3 className={styles.letterTitle}>
            {hasCustomText ? 'Offer letter (edited for this offer)' : 'Offer letter'}
          </h3>
          <div className={styles.letterActions}>
            {hasCustomText && (
              <Button type="button" variant="ghost" size="sm" onClick={revertToTemplate}>
                <RotateCcw size={14} /> Use template text
              </Button>
            )}
            {!isEditingText && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startEditing}
                disabled={!model && !hasCustomText}
              >
                <Pencil size={14} /> Edit text for this offer
              </Button>
            )}
            {isEditingText && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setIsEditingText(false)}
              >
                Done editing
              </Button>
            )}
          </div>
        </div>

        {!hasCustomText && unfilled.length > 0 && (
          <div className={styles.warning} role="status">
            <AlertTriangle size={16} />
            <span>
              This template uses {unfilled.map((k) => `{{${k}}}`).join(', ')}, which offers don’t
              fill — they’ll print blank. Edit the text for this offer or update the template.
            </span>
          </div>
        )}

        {isLoadingTemplate && templateId ? (
          <div className={styles.centered}>
            <Loader size="sm" />
          </div>
        ) : isEditingText ? (
          <div className={styles.editorWrap}>
            <ReactQuill theme="snow" value={custom_letter_html || ''} onChange={onHtmlChange} />
          </div>
        ) : (
          <OfferLetterPreview model={model} customHtml={custom_letter_html} />
        )}
      </section>
    </div>
  );
};

const Fact = ({ label, value }: { label: string; value?: string | null }) => (
  <div className={styles.fact}>
    <dt>{label}</dt>
    <dd>{value || <span className={styles.muted}>—</span>}</dd>
  </div>
);
