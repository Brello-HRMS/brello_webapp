import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import { useDebounce } from '../../../hooks/useDebounce';
import { assignSalarySchema } from '../validation/payrollSchema';

import { useAssignSalary, useDryRun, useEmployeeSalaryStructure } from './useEmployeePayroll';
import { useSalaryTemplates } from './usePayrollConfig';

import type {
  EmployeeSalaryComponent,
  EmployeeSalaryStructure,
  SalaryTemplate,
} from '../types/payrollConfigTypes';

const todayIso = () => new Date().toISOString().split('T')[0];

/**
 * Template to pre-fill when editing: the one the salary was built from (the
 * server records it). Older salaries assigned before that was recorded have no
 * template id; for those fall back to the template with the same components,
 * else the only active template.
 */
export const inferSalaryTemplateId = (
  structure: EmployeeSalaryStructure | null | undefined,
  templates: SalaryTemplate[],
): string => {
  if (structure?.template_id) {
    // A deleted template can't be re-applied; let the user pick another.
    return templates.some((t) => t.id === structure.template_id) ? structure.template_id : '';
  }
  const names = new Set((structure?.components ?? []).map((c) => c.component_name));
  if (names.size > 0) {
    const match = templates.find((t) => {
      const templateNames = (t.components ?? [])
        .map((c) => c.component?.name)
        .filter(Boolean) as string[];
      return templateNames.length === names.size && templateNames.every((name) => names.has(name));
    });
    if (match) return match.id;
  }
  const active = templates.filter((t) => t.is_active);
  return active.length === 1 ? active[0].id : '';
};

/**
 * State and actions for assigning or editing one employee's salary:
 * pick a template, enter CTC and a start date; the breakdown previews
 * automatically. Used by the employee salary page and the payroll run drawer.
 */
export const useSalaryEditor = (
  employeeId: string | null,
  options?: { onSaved?: () => void; startEditing?: boolean },
) => {
  const { salaryStructure, isLoading, error, refetch } = useEmployeeSalaryStructure(employeeId);
  const { templates, isLoading: isTemplatesLoading } = useSalaryTemplates();
  const { assignSalary, isAssigning } = useAssignSalary();
  const { runDryRun, isCalculating } = useDryRun();

  const [isEditing, setIsEditing] = useState(options?.startEditing ?? false);
  const [ctc, setCtc] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso);
  const [previewComponents, setPreviewComponents] = useState<EmployeeSalaryComponent[] | null>(
    null,
  );
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [hasPrefilled, setHasPrefilled] = useState(false);

  const hasSalary = (salaryStructure?.ctc ?? 0) > 0;

  // Pre-fill once data has loaded when the editor opens straight away (drawer).
  if (isEditing && !hasPrefilled && !isLoading && !isTemplatesLoading) {
    setHasPrefilled(true);
    if (hasSalary) setCtc(String(salaryStructure?.ctc ?? ''));
    setTemplateId(inferSalaryTemplateId(salaryStructure, templates));
  }

  const startEdit = () => {
    setCtc(hasSalary ? String(salaryStructure?.ctc ?? '') : '');
    setTemplateId(inferSalaryTemplateId(salaryStructure, templates));
    setEffectiveFrom(todayIso());
    setPreviewComponents(null);
    setOverrides({});
    setHasPrefilled(true);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setPreviewComponents(null);
    setCtc('');
    setTemplateId('');
    setOverrides({});
  };

  const changeTemplate = (value: string) => {
    setTemplateId(value);
    setPreviewComponents(null);
    setOverrides({});
  };

  const changeCtc = (value: string) => {
    setCtc(value);
    setPreviewComponents(null);
  };

  // Preview the breakdown automatically once a template and CTC are entered.
  const debouncedCtc = useDebounce(ctc, 400);
  const requestRef = useRef(0);
  useEffect(() => {
    const ctcNum = Number(debouncedCtc);
    if (!isEditing || !templateId || !(ctcNum > 0)) return;
    const requestId = ++requestRef.current;
    const template = templates.find((t) => t.id === templateId);
    runDryRun({ template_id: templateId, ctc: ctcNum })
      .then((result) => {
        if (requestId !== requestRef.current || !result) return;
        const toComponent =
          (type: 'earning' | 'deduction') =>
          (line: { name: string; calculated_value: number }, i: number) => {
            const tc = template?.components.find((c) => c.component?.name === line.name);
            return {
              component_name: line.name,
              component_type: type,
              value: line.calculated_value,
              calculation_type: tc?.component?.calculation_type ?? 'fixed',
              is_residual: tc?.component?.is_residual ?? false,
              calculation_priority: i,
            } satisfies EmployeeSalaryComponent;
          };
        setPreviewComponents([
          ...result.earnings.map(toComponent('earning')),
          ...result.deductions.map(toComponent('deduction')),
        ]);
      })
      .catch(() => {
        // useDryRun shows the error toast
      });
  }, [debouncedCtc, templateId, isEditing, templates, runDryRun]);

  const displayComponents = useMemo(
    () => previewComponents ?? salaryStructure?.components ?? [],
    [previewComponents, salaryStructure?.components],
  );
  const earnings = useMemo(
    () => displayComponents.filter((c) => c.component_type === 'earning'),
    [displayComponents],
  );
  const deductions = useMemo(
    () => displayComponents.filter((c) => c.component_type === 'deduction'),
    [displayComponents],
  );

  const { displayEarnings, totalEarnings, isExceedingCtc, hasAutoAdjustedResidual } =
    useMemo(() => {
      const ctcNum = Number(isEditing ? ctc : salaryStructure?.ctc || 0);
      let nonResidualSum = 0;
      earnings.forEach((c) => {
        if (!c.is_residual) nonResidualSum += overrides[c.component_name] ?? Number(c.value || 0);
      });
      const mapped = earnings.map((c) =>
        c.is_residual
          ? { ...c, displayValue: Math.max(0, ctcNum - nonResidualSum) }
          : { ...c, displayValue: overrides[c.component_name] ?? Number(c.value || 0) },
      );
      const residual = mapped.find((c) => c.is_residual);
      return {
        displayEarnings: mapped,
        totalEarnings: nonResidualSum + (residual?.displayValue || 0),
        isExceedingCtc: nonResidualSum > ctcNum + 0.1,
        hasAutoAdjustedResidual:
          isEditing &&
          Object.keys(overrides).length > 0 &&
          mapped.some((c) => c.is_residual && c.displayValue !== Number(c.value)),
      };
    }, [earnings, overrides, ctc, isEditing, salaryStructure?.ctc]);

  const save = async (): Promise<boolean> => {
    if (!employeeId) return false;
    const parsed = assignSalarySchema.safeParse({ templateId, ctc, effectiveFrom });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || 'Fill in all required fields.');
      return false;
    }
    if (isExceedingCtc) {
      toast.error('Earnings cannot be more than the annual CTC.');
      return false;
    }
    try {
      await assignSalary({
        user_id: employeeId,
        template_id: templateId,
        ctc: Number(ctc),
        effective_from: effectiveFrom,
        overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
      });
      setIsEditing(false);
      setPreviewComponents(null);
      setOverrides({});
      await refetch();
      options?.onSaved?.();
      return true;
    } catch {
      // useAssignSalary shows the error toast
      return false;
    }
  };

  return {
    salaryStructure,
    isLoading: isLoading || isTemplatesLoading,
    error,
    refetch,
    templates,
    hasSalary,
    isEditing,
    startEdit,
    cancelEdit,
    templateId,
    changeTemplate,
    ctc,
    changeCtc,
    effectiveFrom,
    setEffectiveFrom,
    overrides,
    setOverride: (name: string, value: number) =>
      setOverrides((prev) => ({ ...prev, [name]: value })),
    previewComponents,
    isPreviewing: isCalculating,
    displayEarnings,
    earnings,
    deductions,
    totalEarnings,
    isExceedingCtc,
    hasAutoAdjustedResidual,
    save,
    isSaving: isAssigning,
  };
};

export type SalaryEditor = ReturnType<typeof useSalaryEditor>;
