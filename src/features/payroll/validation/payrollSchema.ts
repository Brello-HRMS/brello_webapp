import { z } from 'zod';

import type { SalaryComponent } from '../types/payrollConfigTypes';

export const getSalaryTemplateSchema = (availableComponents: SalaryComponent[]) =>
  z
    .object({
      name: z.string().trim().min(1, 'Template name is required.'),
      description: z.string(),
      componentIds: z.array(z.string()).min(1, 'At least one component must be selected.'),
      status: z.boolean(),
    })
    .superRefine((data, ctx) => {
      const selectedComponents = availableComponents.filter((component) =>
        data.componentIds.includes(component.id),
      );

      if (data.componentIds.length > 0) {
        // 1. Basic Salary Check
        const hasBasicSalary = selectedComponents.some(
          (component) => component.name === 'Basic Salary' || component.name === 'Basic',
        );
        if (!hasBasicSalary) {
          ctx.addIssue({
            code: 'custom',
            message: 'Template must include "Basic Salary".',
            path: ['componentIds'],
          });
        }

        // 2. UUID-based dependency check: if a selected component's calculate_from points to
        //    another component (not CTC), that base component must also be selected.
        for (const component of selectedComponents) {
          const baseId = component.calculate_from;
          if (baseId) {
            const isBaseCTC = !availableComponents.find((c) => c.id === baseId);
            if (!isBaseCTC && !data.componentIds.includes(baseId)) {
              const baseName = availableComponents.find((c) => c.id === baseId)?.name ?? baseId;
              ctx.addIssue({
                code: 'custom',
                message: `"${component.name}" depends on "${baseName}", which is not in this template.`,
                path: ['componentIds'],
              });
              break;
            }
          }
        }
      }
    });

const positiveAmountSchema = z
  .union([z.string(), z.number()])
  .refine((val) => String(val).trim() !== '' && Number.isFinite(Number(val)) && Number(val) > 0, {
    message: 'Must be a positive number',
  });

const nonNegativeOptionalNumberSchema = z
  .union([z.string(), z.number()])
  .optional()
  .refine(
    (val) =>
      val === undefined ||
      String(val).trim() === '' ||
      (Number.isFinite(Number(val)) && Number(val) >= 0),
    { message: 'Must be 0 or greater' },
  );

export const addComponentSchema = z
  .object({
    name: z.string().trim().min(1, 'Component name is required.'),
    componentType: z.enum(['earning', 'deduction', 'bonus']),
    category: z.enum(['fixed', 'variable', 'statutory']),
    calculationType: z.enum(['fixed', 'percentage', 'residual']),
    // Not asked for "whatever is left of the CTC" (residual) components.
    value: z.union([z.string().trim(), z.number()]),
    calculateFrom: z.string().optional(),
    taxable: z.boolean(),
    status: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const numVal = Number(data.value);
    if (data.calculationType !== 'residual' && String(data.value).trim() === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Amount/Percentage is required.',
        path: ['value'],
      });
      return;
    }
    if (data.calculationType !== 'residual') {
      if (!Number.isFinite(numVal) || numVal < 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Amount/Percentage must be 0 or greater.',
          path: ['value'],
        });
      }
      if (data.calculationType === 'percentage' && numVal > 100) {
        ctx.addIssue({
          code: 'custom',
          message: 'Percentage cannot exceed 100%.',
          path: ['value'],
        });
      }
    }
    if (data.calculationType === 'percentage' && data.calculateFrom === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Base component is required for percentage calculation.',
        path: ['calculateFrom'],
      });
    }
  });

export const assignSalarySchema = z.object({
  templateId: z.string().min(1, 'Template is required.'),
  ctc: positiveAmountSchema,
  effectiveFrom: z.string().min(1, 'Effective from date is required.'),
});

export const dryRunSchema = z.object({
  templateId: z.string().min(1, 'Template is required.'),
  ctc: positiveAmountSchema,
  bonus: nonNegativeOptionalNumberSchema,
  loanEmi: nonNegativeOptionalNumberSchema,
  lwpDays: z
    .union([z.string(), z.number()])
    .optional()
    .refine(
      (val) =>
        val === undefined ||
        String(val).trim() === '' ||
        (Number.isFinite(Number(val)) && Number(val) >= 0 && Number(val) <= 31),
      { message: 'LWP days must be between 0 and 31' },
    ),
  otherDeductions: nonNegativeOptionalNumberSchema,
});

export const payrollCycleSchema = z
  .object({
    financial_start_month: z.string().min(1, 'Financial start month is required.'),
    payout_type: z.enum(['last_working_day', 'first_working_day', 'custom']),
    payout_date: z.number().nullable().optional(),
    attendance_cutoff_type: z.enum(['days_before_month_end', 'fixed_date']),
    attendance_cutoff_value: z
      .number({ message: 'Enter a valid cutoff value.' })
      .min(0, 'Cutoff value cannot be negative.'),
  })
  .superRefine((d, ctx) => {
    if (d.payout_type === 'custom') {
      if (
        d.payout_date === null ||
        d.payout_date === undefined ||
        d.payout_date < 1 ||
        d.payout_date > 31
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['payout_date'],
          message: 'Custom payout date must be between 1 and 31.',
        });
      }
    }
    if (
      d.attendance_cutoff_type === 'fixed_date' &&
      (d.attendance_cutoff_value < 1 || d.attendance_cutoff_value > 31)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['attendance_cutoff_value'],
        message: 'Fixed cutoff date must be between 1 and 31.',
      });
    }
    if (d.attendance_cutoff_type === 'days_before_month_end' && d.attendance_cutoff_value > 28) {
      ctx.addIssue({
        code: 'custom',
        path: ['attendance_cutoff_value'],
        message: 'Days before month end cannot exceed 28.',
      });
    }
  });

export const statutoryPfSchema = z
  .object({
    employee_contribution: z
      .number({ message: 'Enter a valid contribution percentage.' })
      .min(0, 'Employee contribution cannot be negative.')
      .max(100, 'Employee contribution cannot exceed 100%.'),
    employer_contribution: z
      .number({ message: 'Enter a valid contribution percentage.' })
      .min(0, 'Employer contribution cannot be negative.')
      .max(100, 'Employer contribution cannot exceed 100%.'),
    minimum_salary_threshold: z
      .number({ message: 'Enter a valid threshold.' })
      .min(0, 'Minimum salary threshold cannot be negative.'),
    is_enabled: z.boolean(),
    effective_from: z.string().optional(),
  })
  .refine((d) => !d.is_enabled || (d.effective_from && d.effective_from.trim().length > 0), {
    message: 'Effective from date is required when PF is enabled.',
    path: ['effective_from'],
  });

export const runAdjustmentSchema = z.object({
  adjustment_type: z.enum(['bonus', 'deduction']),
  amount: z
    .number({ message: 'Enter a positive adjustment amount' })
    .finite('Enter a positive adjustment amount')
    .gt(0, 'Enter a positive adjustment amount'),
  reason: z.string().trim().max(300, 'Reason must be at most 300 characters').optional(),
});

export const disburseRunSchema = z.object({
  reference: z
    .string()
    .trim()
    .max(100, 'Bank / UTR reference must be at most 100 characters')
    .optional(),
});
