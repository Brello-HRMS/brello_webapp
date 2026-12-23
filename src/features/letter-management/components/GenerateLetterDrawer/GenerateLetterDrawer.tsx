import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

import { Button, Dialog, Select } from '../../../../components/common';
import {
  useEmployeeSearch,
  useGenerateIssuedLetter,
  useIssuedLetterDownload,
  useResolveIssuedLetter,
} from '../../hooks/useIssuedLetters';
import { useLetterCategories } from '../../hooks/useLetterCategories';
import { useLetterTemplates, useVariableRegistry } from '../../hooks/useLetterTemplates';

import styles from './GenerateLetterDrawer.module.scss';

import type { GenerateLetterResponse, RenderModel } from '../../types/letterTypes';

interface GenerateLetterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pre-select an employee, e.g. when opened from their profile. */
  defaultEmployeeId?: string;
}

const createIdempotencyKey = () => crypto.randomUUID();

const LetterPreview: React.FC<{ preview: RenderModel }> = ({ preview }) => (
  <div className={styles.previewPanel}>
    {preview.heading && <h4 className={styles.previewHeading}>{preview.heading}</h4>}
    {preview.paragraphs.map((paragraph, index) =>
      paragraph.trim() ? (
        <p key={index} className={styles.previewParagraph}>
          {paragraph}
        </p>
      ) : null,
    )}
    {preview.bulletList.length > 0 && (
      <ul className={styles.previewBulletList}>
        {preview.bulletList.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    )}
    {preview.salaryTable && (
      <table className={styles.previewSalaryTable}>
        <thead>
          <tr>
            <th>Component</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {preview.salaryTable.components.map((row) => (
            <tr key={row.component_name}>
              <td>{row.component_name}</td>
              <td>{row.amount}</td>
            </tr>
          ))}
          <tr className={styles.previewTotalRow}>
            <td>Total</td>
            <td>{preview.salaryTable.total}</td>
          </tr>
        </tbody>
      </table>
    )}
    {preview.signatory && (
      <div className={styles.previewSignatory}>
        <p>{preview.signatory.name}</p>
        <p className={styles.mutedText}>{preview.signatory.designation}</p>
      </div>
    )}
  </div>
);

/**
 * Issue a letter: pick the employee and template on one screen, check the
 * filled-in preview below, issue. Missing data links to where it's fixed.
 */
export const GenerateLetterDrawer: React.FC<GenerateLetterDrawerProps> = ({
  isOpen,
  onClose,
  defaultEmployeeId,
}) => {
  const [employeeId, setEmployeeId] = useState<string>(defaultEmployeeId ?? '');
  const [templateId, setTemplateId] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [result, setResult] = useState<GenerateLetterResponse | null>(null);

  const { data: employeesRes, isLoading: isLoadingEmployees } = useEmployeeSearch();
  const { data: templatesRes, isLoading: isLoadingTemplates } = useLetterTemplates({
    status: 'PUBLISHED',
  });
  const { data: categoriesRes } = useLetterCategories();
  const { data: registryRes } = useVariableRegistry();

  const {
    mutate: resolve,
    data: resolveResponse,
    isPending: isResolving,
    reset: resetResolve,
  } = useResolveIssuedLetter();
  const { mutate: generate, isPending: isGenerating } = useGenerateIssuedLetter();
  const { mutate: downloadLetter, isPending: isDownloading } = useIssuedLetterDownload();

  const reset = useCallback(
    (keepEmployee = false) => {
      if (!keepEmployee) setEmployeeId(defaultEmployeeId ?? '');
      setTemplateId('');
      setIdempotencyKey('');
      setResult(null);
      resetResolve();
    },
    [defaultEmployeeId, resetResolve],
  );

  // Start fresh every time the drawer opens.
  useEffect(() => {
    if (isOpen) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Resolve the preview as soon as both are chosen; each new pair is a new issue attempt.
  useEffect(() => {
    if (!employeeId || !templateId) return;
    setIdempotencyKey(createIdempotencyKey());
    resolve({ employee_id: employeeId, template_id: templateId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, templateId]);

  const employeeOptions = useMemo(
    () =>
      (employeesRes?.data || []).map((employee) => ({
        label: `${employee.name}${employee.profile?.employee_id ? ` — ${employee.profile.employee_id}` : ''}`,
        value: employee.id,
      })),
    [employeesRes],
  );

  const templateOptions = useMemo(() => {
    const categoryName = Object.fromEntries((categoriesRes?.data || []).map((c) => [c.id, c.name]));
    return (templatesRes?.data || []).map((t) => ({
      label: t.name,
      value: t.id,
      description: categoryName[t.category_id],
    }));
  }, [templatesRes, categoriesRes]);

  const variableCategory = useMemo(() => {
    const map: Record<string, { label: string; category: string }> = {};
    (registryRes?.data || []).forEach((group) =>
      group.variables.forEach((v) => {
        map[v.key] = { label: v.label, category: v.category };
      }),
    );
    return map;
  }, [registryRes]);

  const hasPair = !!employeeId && !!templateId;
  const preview = hasPair ? resolveResponse?.data.preview : undefined;
  const missing = hasPair ? resolveResponse?.data.missing || [] : [];
  const canIssue = hasPair && !isResolving && !!preview && missing.length === 0;
  const employeeName =
    (employeesRes?.data || []).find((e) => e.id === employeeId)?.name ?? 'the employee';

  /** Where each kind of missing value is fixed. */
  const fixLinkFor = (key: string) => {
    const category = variableCategory[key]?.category;
    if (category === 'Organization') {
      return { to: '/organisation/profile', label: 'Organisation profile' };
    }
    if (category === 'Signatory') {
      return { to: '/letter-management/setup?tab=signatories', label: 'Signatories' };
    }
    if (category === 'Employee' || category === 'Employment' || category === 'Payroll') {
      return { to: `/employee/profile/${employeeId}`, label: `${employeeName}'s profile` };
    }
    return { to: `/letter-management/templates/${templateId}`, label: 'the template' };
  };

  const handleIssue = () => {
    generate(
      { params: { employee_id: employeeId, template_id: templateId }, idempotencyKey },
      { onSuccess: (response) => setResult(response.data) },
    );
  };

  const handleClose = () => {
    onClose();
    reset();
  };

  const actions = result ? (
    <>
      <Button variant="secondary" onClick={() => reset(true)} style={{ flex: 1 }}>
        Issue another
      </Button>
      <Button
        variant="primary"
        onClick={() => downloadLetter(result.letterId)}
        isLoading={isDownloading}
        style={{ flex: 1 }}
      >
        Download
      </Button>
    </>
  ) : (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={isGenerating} style={{ flex: 1 }}>
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleIssue}
        disabled={!canIssue}
        isLoading={isGenerating}
        style={{ flex: 1 }}
      >
        Issue letter
      </Button>
    </>
  );

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      title="Issue letter"
      position="right"
      maxWidth="560px"
      actions={actions}
    >
      {result ? (
        <div className={styles.successState}>
          <CheckCircle2 size={48} className={styles.successIcon} />
          <h3 className={styles.successTitle}>Letter issued</h3>
          <p className={styles.successDescription}>
            <strong>{result.letterNumber}</strong> is ready, and {employeeName} can see it under My
            letters.
          </p>
        </div>
      ) : (
        <div className={styles.stepContainer}>
          <Select
            label="Employee"
            placeholder={isLoadingEmployees ? 'Loading employees…' : 'Search employees'}
            options={employeeOptions}
            value={employeeId}
            onChange={(value) => setEmployeeId(String(value))}
            disabled={isLoadingEmployees}
            required
          />
          <div>
            <Select
              label="Template"
              placeholder={isLoadingTemplates ? 'Loading templates…' : 'Choose a template'}
              options={templateOptions}
              value={templateId}
              onChange={(value) => setTemplateId(String(value))}
              disabled={isLoadingTemplates}
              required
            />
            {!isLoadingTemplates && templateOptions.length === 0 && (
              <p className={styles.mutedText}>
                No published templates yet.{' '}
                <Link to="/letter-management/templates/new">Create a template</Link>
              </p>
            )}
          </div>

          {hasPair && isResolving && <p className={styles.mutedText}>Preparing preview…</p>}

          {missing.length > 0 && (
            <div className={styles.warningBanner} role="alert">
              <AlertTriangle size={18} />
              <div>
                <p className={styles.warningTitle}>Some details are missing</p>
                <p className={styles.warningDescription}>
                  Add these, then come back to issue the letter:
                </p>
                <ul className={styles.missingList}>
                  {missing.map((key) => {
                    const fix = fixLinkFor(key);
                    return (
                      <li key={key}>
                        {variableCategory[key]?.label ?? key} —{' '}
                        <Link to={fix.to} target="_blank" rel="noopener noreferrer">
                          update in {fix.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => resolve({ employee_id: employeeId, template_id: templateId })}
                >
                  Check again
                </button>
              </div>
            </div>
          )}

          {preview && <LetterPreview preview={preview} />}
        </div>
      )}
    </Dialog>
  );
};

export default GenerateLetterDrawer;
