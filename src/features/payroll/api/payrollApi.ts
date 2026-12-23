import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';

import type {
  PayrollCycleConfig,
  StatutoryPFConfig,
  SalaryComponent,
  SalaryTemplate,
  ApiResponse,
  EmployeeListResponse,
  EmployeeSalaryInfo,
  EmployeeSalaryStructure,
  AssignSalaryPayload,
  DryRunPayload,
  DryRunResult,
  BulkAssignSalaryPayload,
  UpdateEmployeeSalaryPayload,
  PropagationImpact,
  ApplyPropagationPayload,
  PayrollRun,
  PayrollRunStatus,
  PayrollRunItem,
  PayrollItemStatus,
  PrepareRunSummary,
  RunValidationResult,
  ProcessRunResult,
  CalculateRunResult,
  PayrollPayoutStatus,
  DisburseRunPayload,
  DisburseRunResult,
  PayrollAdjustment,
  CreateAdjustmentPayload,
  PayrollPayslip,
  PayrollRunReport,
  MyPayslipSummary,
  FinancialMonth,
} from '../types/payrollConfigTypes';

const BASE_URL = `${envVars.BRELLO_BASE_API}/payroll`;

// --- Payroll Settings ---
export const getPayrollSettings = async (): Promise<PayrollCycleConfig> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollCycleConfig>>(
    `${BASE_URL}/configurations`,
  );
  return response.data;
};

export const updatePayrollSettings = async (
  data: PayrollCycleConfig,
): Promise<PayrollCycleConfig> => {
  const response = await apiClient.put<unknown, ApiResponse<PayrollCycleConfig>>(
    `${BASE_URL}/configurations`,
    data,
  );
  return response.data;
};

// --- Component Master ---
export const getSalaryComponents = async (): Promise<SalaryComponent[]> => {
  const response = await apiClient.get<unknown, ApiResponse<SalaryComponent[]>>(
    `${BASE_URL}/component-master`,
  );
  return response.data;
};

export const createSalaryComponent = async (
  data: Partial<SalaryComponent>,
): Promise<SalaryComponent> => {
  const response = await apiClient.post<unknown, ApiResponse<SalaryComponent>>(
    `${BASE_URL}/component-master`,
    data,
  );
  return response.data;
};

export const updateSalaryComponent = async (
  id: string,
  data: Partial<SalaryComponent>,
): Promise<SalaryComponent> => {
  const response = await apiClient.put<unknown, ApiResponse<SalaryComponent>>(
    `${BASE_URL}/component-master/${id}`,
    data,
  );
  return response.data;
};

export const deleteSalaryComponent = async (id: string): Promise<void> => {
  await apiClient.delete(`${BASE_URL}/component-master/${id}`);
};

// --- PF Configuration ---
export const getPfConfig = async (): Promise<StatutoryPFConfig> => {
  const response = await apiClient.get<unknown, ApiResponse<StatutoryPFConfig>>(
    `${BASE_URL}/statutory-pf-config`,
  );
  return response.data;
};

export const updatePfConfig = async (data: StatutoryPFConfig): Promise<StatutoryPFConfig> => {
  const response = await apiClient.put<unknown, ApiResponse<StatutoryPFConfig>>(
    `${BASE_URL}/statutory-pf-config`,
    data,
  );
  return response.data;
};

// --- Salary Templates ---
export const getSalaryTemplates = async (): Promise<SalaryTemplate[]> => {
  const response = await apiClient.get<unknown, ApiResponse<SalaryTemplate[]>>(
    `${BASE_URL}/salary-templates`,
  );
  return response.data;
};

export const createSalaryTemplate = async (
  data: Partial<SalaryTemplate>,
): Promise<SalaryTemplate> => {
  const response = await apiClient.post<unknown, ApiResponse<SalaryTemplate>>(
    `${BASE_URL}/salary-templates`,
    data,
  );
  return response.data;
};

export const updateSalaryTemplate = async (
  id: string,
  data: Partial<SalaryTemplate>,
): Promise<SalaryTemplate> => {
  const response = await apiClient.put<unknown, ApiResponse<SalaryTemplate>>(
    `${BASE_URL}/salary-templates/${id}`,
    data,
  );
  return response.data;
};

export const getSalaryTemplate = async (id: string): Promise<SalaryTemplate> => {
  const response = await apiClient.get<unknown, ApiResponse<SalaryTemplate>>(
    `${BASE_URL}/salary-templates/${id}`,
  );
  return response.data;
};

export const deleteSalaryTemplate = async (id: string): Promise<void> => {
  await apiClient.delete(`${BASE_URL}/salary-templates/${id}`);
};

// --- Employee Payroll ---
export const getEmployeesList = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  department_id?: string;
}): Promise<EmployeeListResponse> => {
  const response = await apiClient.get<unknown, ApiResponse<EmployeeListResponse>>(
    `${BASE_URL}/employees`,
    { params },
  );
  return response.data;
};

export const assignEmployeeSalary = async (data: AssignSalaryPayload): Promise<void> => {
  await apiClient.post(`${BASE_URL}/employee-salary-assignments`, data);
};

export const getEmployeeSalaryStructure = async (
  userId: string,
): Promise<EmployeeSalaryStructure> => {
  const response = await apiClient.get<unknown, ApiResponse<EmployeeSalaryStructure>>(
    `${BASE_URL}/employees/${userId}/salary`,
  );
  return response.data;
};

export const getEmployeeSalaryHistory = async (userId: string): Promise<EmployeeSalaryInfo[]> => {
  const response = await apiClient.get<unknown, ApiResponse<EmployeeSalaryInfo[]>>(
    `${BASE_URL}/employees/${userId}/salary/history`,
  );
  return response.data;
};

// --- Dry Run ---
export const runDryRun = async (data: DryRunPayload): Promise<DryRunResult> => {
  const response = await apiClient.post<unknown, ApiResponse<DryRunResult>>(
    `${BASE_URL}/simulations/dry-run`,
    data,
  );
  return response.data;
};

// --- Bulk Assignment & Propagation ---
export const bulkAssignEmployeeSalary = async (
  data: BulkAssignSalaryPayload,
): Promise<{ assigned: number; failed: string[] }> => {
  const response = await apiClient.post<
    unknown,
    ApiResponse<{ assigned: number; failed: string[] }>
  >(`${BASE_URL}/employee-salary-assignments/bulk`, data);
  return response.data;
};

export const updateEmployeeSalaryStructure = async (
  userId: string,
  data: UpdateEmployeeSalaryPayload,
): Promise<EmployeeSalaryStructure> => {
  const response = await apiClient.put<unknown, ApiResponse<EmployeeSalaryStructure>>(
    `${BASE_URL}/employees/${userId}/salary`,
    data,
  );
  return response.data;
};

export const previewComponentPropagation = async (
  componentId: string,
): Promise<PropagationImpact> => {
  const response = await apiClient.get<unknown, ApiResponse<PropagationImpact>>(
    `${BASE_URL}/propagation/preview`,
    { params: { component_id: componentId } },
  );
  return response.data;
};

export const applyComponentPropagation = async (
  data: ApplyPropagationPayload,
): Promise<{ updated: number; skipped: number }> => {
  const response = await apiClient.post<unknown, ApiResponse<{ updated: number; skipped: number }>>(
    `${BASE_URL}/propagation/apply`,
    data,
  );
  return response.data;
};

// --- Payroll Runs ---
export const getPayrollRuns = async (params?: {
  status?: PayrollRunStatus;
  year?: number;
  /** Published (pending) or paid runs; implies status=locked on the server. */
  payout_status?: PayrollPayoutStatus;
}): Promise<PayrollRun[]> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollRun[]>>(`${BASE_URL}/runs`, {
    params,
  });
  return response.data;
};

export const createPayrollRun = async (data: {
  month: FinancialMonth;
  year: number;
}): Promise<PayrollRun> => {
  const response = await apiClient.post<unknown, ApiResponse<PayrollRun>>(`${BASE_URL}/runs`, data);
  return response.data;
};

export const getPayrollRun = async (runId: string): Promise<PayrollRun> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollRun>>(
    `${BASE_URL}/runs/${runId}`,
  );
  return response.data;
};

export const deletePayrollRun = async (runId: string): Promise<void> => {
  await apiClient.delete(`${BASE_URL}/runs/${runId}`);
};

export const preparePayrollRun = async (runId: string): Promise<PrepareRunSummary> => {
  const response = await apiClient.post<unknown, ApiResponse<PrepareRunSummary>>(
    `${BASE_URL}/runs/${runId}/prepare`,
  );
  return response.data;
};

export const validatePayrollRun = async (runId: string): Promise<RunValidationResult> => {
  const response = await apiClient.get<unknown, ApiResponse<RunValidationResult>>(
    `${BASE_URL}/runs/${runId}/validation`,
  );
  return response.data;
};

export const getPayrollRunItems = async (
  runId: string,
  params?: { status?: PayrollItemStatus; page?: number; limit?: number },
): Promise<{
  data: PayrollRunItem[];
  pagination: { page: number; limit: number; total: number };
}> => {
  const response = await apiClient.get<
    unknown,
    ApiResponse<{
      data: PayrollRunItem[];
      pagination: { page: number; limit: number; total: number };
    }>
  >(`${BASE_URL}/runs/${runId}/items`, { params });
  return response.data;
};

export const getPayrollRunItem = async (runId: string, itemId: string): Promise<PayrollRunItem> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollRunItem>>(
    `${BASE_URL}/runs/${runId}/items/${itemId}`,
  );
  return response.data;
};

export const processPayrollRun = async (runId: string): Promise<ProcessRunResult> => {
  const response = await apiClient.post<unknown, ApiResponse<ProcessRunResult>>(
    `${BASE_URL}/runs/${runId}/process`,
  );
  return response.data;
};

/** Prepares a draft run (roster, attendance, salaries) and processes it in one call. */
export const calculatePayrollRun = async (runId: string): Promise<CalculateRunResult> => {
  const response = await apiClient.post<unknown, ApiResponse<CalculateRunResult>>(
    `${BASE_URL}/runs/${runId}/calculate`,
  );
  return response.data;
};

export const reprocessPayrollRunItem = async (
  runId: string,
  itemId: string,
): Promise<PayrollRunItem> => {
  const response = await apiClient.post<unknown, ApiResponse<PayrollRunItem>>(
    `${BASE_URL}/runs/${runId}/items/${itemId}/reprocess`,
  );
  return response.data;
};

export const lockPayrollRun = async (runId: string): Promise<PayrollRun> => {
  const response = await apiClient.post<unknown, ApiResponse<PayrollRun>>(
    `${BASE_URL}/runs/${runId}/lock`,
  );
  return response.data;
};

export const disbursePayrollRun = async (
  runId: string,
  data: DisburseRunPayload,
): Promise<DisburseRunResult> => {
  const response = await apiClient.post<unknown, ApiResponse<DisburseRunResult>>(
    `${BASE_URL}/runs/${runId}/disburse`,
    data,
  );
  return response.data;
};

// --- Run Adjustments ---
export const getRunItemAdjustments = async (
  runId: string,
  itemId: string,
): Promise<PayrollAdjustment[]> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollAdjustment[]>>(
    `${BASE_URL}/runs/${runId}/items/${itemId}/adjustments`,
  );
  return response.data;
};

export const addRunItemAdjustment = async (
  runId: string,
  itemId: string,
  data: CreateAdjustmentPayload,
): Promise<PayrollAdjustment> => {
  const response = await apiClient.post<unknown, ApiResponse<PayrollAdjustment>>(
    `${BASE_URL}/runs/${runId}/items/${itemId}/adjustments`,
    data,
  );
  return response.data;
};

export const deleteRunItemAdjustment = async (
  runId: string,
  adjustmentId: string,
): Promise<void> => {
  await apiClient.delete(`${BASE_URL}/runs/${runId}/adjustments/${adjustmentId}`);
};

// --- Admin Payslips & Reports ---
export const getAdminPayslip = async (runId: string, itemId: string): Promise<PayrollPayslip> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollPayslip>>(
    `${BASE_URL}/runs/${runId}/payslips/${itemId}`,
  );
  return response.data;
};

export const getPayrollRunReport = async (runId: string): Promise<PayrollRunReport> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollRunReport>>(
    `${BASE_URL}/runs/${runId}/report`,
  );
  return response.data;
};

export const getAdminPayslipPdfUrl = async (
  runId: string,
  itemId: string,
): Promise<{ url: string }> => {
  const response = await apiClient.get<unknown, ApiResponse<{ url: string }>>(
    `${BASE_URL}/runs/${runId}/payslips/${itemId}/pdf`,
  );
  return response.data;
};

// --- Employee Self-Service Payslips ---
export const getMyPayslips = async (): Promise<MyPayslipSummary[]> => {
  const response = await apiClient.get<unknown, ApiResponse<MyPayslipSummary[]>>(
    `${BASE_URL}/me/payslips`,
  );
  return response.data;
};

export const getMyPayslipDetail = async (itemId: string): Promise<PayrollPayslip> => {
  const response = await apiClient.get<unknown, ApiResponse<PayrollPayslip>>(
    `${BASE_URL}/me/payslips/${itemId}`,
  );
  return response.data;
};

export const getMyPayslipPdfUrl = async (itemId: string): Promise<{ url: string }> => {
  const response = await apiClient.get<unknown, ApiResponse<{ url: string }>>(
    `${BASE_URL}/me/payslips/${itemId}/pdf`,
  );
  return response.data;
};

export const getMySalaryStructure = async (): Promise<EmployeeSalaryStructure | null> => {
  const response = await apiClient.get<unknown, ApiResponse<EmployeeSalaryStructure | null>>(
    `${BASE_URL}/me/salary`,
  );
  return response.data;
};
