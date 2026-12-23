import { useEffect, useRef } from 'react';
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

const PROCESSING_POLL_MS = 4000;

/**
 * Loads one run. While the server is processing it in the background the run
 * is polled, and the run's items and checks are refreshed once it finishes.
 */
export const usePayrollRunDetail = (runId: string | undefined) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['payroll', 'run', runId],
    queryFn: () => payrollApi.getPayrollRun(runId!),
    enabled: !!runId,
    refetchInterval: (q) =>
      q.state.data?.run_status === 'processing' ? PROCESSING_POLL_MS : false,
  });

  const status = query.data?.run_status;
  const previousStatus = useRef(status);
  useEffect(() => {
    const wasProcessing = previousStatus.current === 'processing';
    previousStatus.current = status;
    if (!wasProcessing || !status || status === 'processing') return;
    queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
    queryClient.invalidateQueries({ queryKey: ['payroll', 'run-validation', runId] });
    queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
    if (status === 'completed') toast.success('Payroll calculated');
    else toast.error('Payroll calculation stopped. Check the run and try again.');
  }, [status, runId, queryClient]);

  return query;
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
      if (res.queued) {
        toast.info(
          `Processing ${res.total ?? 'all'} employee(s) in the background. This page updates when it finishes.`,
        );
        return;
      }
      toast.success(
        `Processed ${res.processed} employee(s)${res.errors ? ` (${res.errors} error)` : ''}`,
      );
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to process payroll run'));
    },
  });
};

/**
 * "Calculate payroll" in one step: while the run is a draft it first prepares
 * the roster (attendance, leave, salary snapshot for every eligible employee)
 * and then processes it. A calculated run is simply processed again. Both
 * server steps are safe to repeat until the run is published.
 */
export const useCalculatePayrollRun = (runId: string) => {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
    queryClient.invalidateQueries({ queryKey: ['payroll', 'run', runId] });
    queryClient.invalidateQueries({ queryKey: ['payroll', 'run-validation', runId] });
    queryClient.invalidateQueries({ queryKey: ['payroll', 'run-items', runId] });
  };
  return useMutation({
    mutationFn: async (runStatus: PayrollRunStatus) => {
      const prepared =
        runStatus === 'draft' ? await payrollApi.preparePayrollRun(runId) : undefined;
      if (prepared && prepared.total_employees === 0) {
        throw new Error('No eligible employees found for this pay period.');
      }
      const processed = await payrollApi.processPayrollRun(runId);
      return { prepared, processed };
    },
    onSuccess: ({ processed }) => {
      invalidate();
      if (processed.queued) {
        toast.info(
          `Calculating ${processed.total ?? 'all'} employees in the background. This page updates when it finishes.`,
        );
        return;
      }
      toast.success(
        processed.errors
          ? `Calculated ${processed.processed} employees. ${processed.errors} need attention.`
          : `Calculated payroll for ${processed.processed} employees`,
      );
    },
    onError: (err: unknown) => {
      // Preparing may have succeeded even if processing failed.
      invalidate();
      toast.error(
        getApiErrorMessage(err, (err as Error)?.message || 'Failed to calculate payroll'),
      );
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
      toast.success('Employee recalculated');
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
      toast.success('Payroll approved. Payslips are being published to employees.');
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to publish payslips'));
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
      toast.success(`Marked ${res.marked_paid} employees as paid`);
    },
    onError: (err: unknown) => {
      toast.error(getApiErrorMessage(err, 'Failed to mark payroll as paid'));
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
      toast.success('Adjustment added');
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
