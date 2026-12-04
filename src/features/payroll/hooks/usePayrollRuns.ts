import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';

import * as payrollApi from '../api/payrollApi';

import type {
  CreateAdjustmentPayload,
  DisburseRunPayload,
  FinancialMonth,
  PayrollItemStatus,
  PayrollRunStatus,
} from '../types/payrollConfigTypes';

const getApiErrorMessage = (err: unknown, fallback: string): string => {
  const maybeResponse = (err as { response?: { data?: { message?: string } } })?.response;
  return maybeResponse?.data?.message || fallback;
};

export const usePayrollRuns = (filters?: { status?: PayrollRunStatus; year?: number }) => {
  return useQuery({
    queryKey: ['payroll', 'runs', filters],
    queryFn: () => payrollApi.getPayrollRuns(filters),
  });
};

export const useCreatePayrollRun = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { month: FinancialMonth; year: number }) =>
      payrollApi.createPayrollRun(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      toast.success('Payroll run created');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to create payroll run'));
    },
  });
};

export const useDeletePayrollRun = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (runId: string) => payrollApi.deletePayrollRun(runId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      toast.success('Draft payroll run deleted');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to delete payroll run'));
    },
  });
};

export const usePayrollRunDetail = (runId: string | undefined) => {
  return useQuery({
    queryKey: ['payroll', 'run', runId],
    queryFn: () => payrollApi.getPayrollRun(runId!),
    enabled: !!runId,
  });
};

export const usePayrollRunValidation = (runId: string | undefined) => {
  return useQuery({
    queryKey: ['payroll', 'run-validation', runId],
    queryFn: () => payrollApi.validatePayrollRun(runId!),
    enabled: !!runId,
  });
};

export const usePayrollRunItems = (
  runId: string | undefined,
  params?: { status?: PayrollItemStatus; page?: number; limit?: number },
) => {
  return useQuery({
    queryKey: ['payroll', 'run-items', runId, params],
    queryFn: () => payrollApi.getPayrollRunItems(runId!, params),
    enabled: !!runId,
  });
};

export const usePreparePayrollRun = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => payrollApi.preparePayrollRun(runId),
    onSuccess: (summary) => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-validation', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
      toast.success(`Prepared ${summary.total_employees} employee(s)`);
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to prepare payroll run'));
    },
  });
};

export const useProcessPayrollRun = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => payrollApi.processPayrollRun(runId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-validation', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
      toast.success(
        `Processed ${res.processed} employee(s)${res.errors ? ` (${res.errors} error)` : ''}`,
      );
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to process payroll run'));
    },
  });
};

export const useReprocessPayrollItem = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => payrollApi.reprocessPayrollRunItem(runId, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-validation', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
      toast.success('Employee salary recalculated');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to recalculate employee'));
    },
  });
};

export const useLockPayrollRun = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => payrollApi.lockPayrollRun(runId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
      toast.success('Payroll run locked and payslips sent');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to lock payroll run'));
    },
  });
};

export const useDisbursePayrollRun = (runId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DisburseRunPayload) => payrollApi.disbursePayrollRun(runId, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
      toast.success(`Marked ${res.marked_paid} employee(s) as disbursed`);
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to record disbursement'));
    },
  });
};

export const useRunItemAdjustments = (runId: string | undefined, itemId: string | null) => {
  return useQuery({
    queryKey: ['payroll', 'item-adjustments', runId, itemId],
    queryFn: () => payrollApi.getRunItemAdjustments(runId!, itemId!),
    enabled: !!runId && !!itemId,
  });
};

export const useAddRunItemAdjustment = (runId: string, itemId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAdjustmentPayload) =>
      payrollApi.addRunItemAdjustment(runId, itemId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'item-adjustments', runId, itemId] });
      toast.success('Adjustment added — reprocess employee to reflect in net pay');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to add adjustment'));
    },
  });
};

export const useDeleteRunItemAdjustment = (runId: string, itemId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (adjustmentId: string) => payrollApi.deleteRunItemAdjustment(runId, adjustmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'item-adjustments', runId, itemId] });
      toast.success('Adjustment removed');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to remove adjustment'));
    },
  });
};

export const useAdminPayslip = (runId: string | undefined, itemId: string | null) => {
  return useQuery({
    queryKey: ['payroll', 'admin-payslip', runId, itemId],
    queryFn: () => payrollApi.getAdminPayslip(runId!, itemId!),
    enabled: !!runId && !!itemId,
  });
};

export const useMyPayslips = () => {
  return useQuery({
    queryKey: ['payroll', 'my-payslips'],
    queryFn: () => payrollApi.getMyPayslips(),
  });
};

export const useMyPayslipDetail = (itemId: string | null) => {
  return useQuery({
    queryKey: ['payroll', 'my-payslip-detail', itemId],
    queryFn: () => payrollApi.getMyPayslipDetail(itemId!),
    enabled: !!itemId,
  });
};

export const useMySalaryStructure = () => {
  return useQuery({
    queryKey: ['payroll', 'my-salary'],
    queryFn: () => payrollApi.getMySalaryStructure(),
  });
};
