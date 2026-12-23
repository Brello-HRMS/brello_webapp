import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createShift,
  updateShift,
  deleteShift,
  createWeeklyOff,
  updateWeeklyOff,
  deleteWeeklyOff,
  createRule,
  updateRule,
  assignRuleToDepartments,
  assignRuleToEmployees,
} from '../../../../api/attendance';
import { showToast } from '../../../ToastFeature/ShowToast';
import { unassignRuleFromDepartments, unassignRuleFromEmployees } from '../../api/attendanceApi';

import type {
  ICreateShiftForm,
  ICreateWeeklyOffForm,
  ICreateRuleForm,
  IRule,
} from '../types/setupTypes';
import type { ApiError } from '../../../../types/common';

/**
 * One "attendance policy" = shift + weekly-off pattern + rule + who it applies to.
 * The backend keeps these as separate records; this saves them together.
 */
export interface AttendancePolicyInput {
  shift: ICreateShiftForm;
  weeklyOff: ICreateWeeklyOffForm;
  rule: Omit<ICreateRuleForm, 'shift_id' | 'weekly_off_id'>;
  departmentIds: string[];
  employeeIds: string[];
  /** Already-assigned departments / employees to take off this policy (edit only). */
  removeDepartmentIds?: string[];
  removeEmployeeIds?: string[];
}

const extractId = (res: unknown): string | undefined => {
  const r = res as { data?: { id?: string; data?: { id?: string } }; id?: string } | undefined;
  return r?.data?.id ?? r?.data?.data?.id ?? r?.id;
};

const errorMessage = (err: unknown, fallback: string) => {
  const e = err as ApiError & { message?: string };
  return e?.response?.data?.message || e?.message || fallback;
};

const assign = async (ruleId: string, departmentIds: string[], employeeIds: string[]) => {
  if (departmentIds.length > 0) await assignRuleToDepartments(ruleId, departmentIds);
  if (employeeIds.length > 0) await assignRuleToEmployees(ruleId, employeeIds);
};

export const useAttendancePolicy = () => {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['attendance_shifts'] });
    queryClient.invalidateQueries({ queryKey: ['attendance_weekly_offs'] });
    queryClient.invalidateQueries({ queryKey: ['attendance_rules'] });
    queryClient.invalidateQueries({ queryKey: ['rule_assignments'] });
  };

  const createMutation = useMutation({
    mutationFn: async (input: AttendancePolicyInput) => {
      let shiftId: string | undefined;
      let weeklyOffId: string | undefined;
      try {
        shiftId = extractId(await createShift(input.shift));
        weeklyOffId = extractId(await createWeeklyOff(input.weeklyOff));
        if (!shiftId || !weeklyOffId) throw new Error('Could not save the working hours');
        const ruleId = extractId(
          await createRule({ ...input.rule, shift_id: shiftId, weekly_off_id: weeklyOffId }),
        );
        if (!ruleId) throw new Error('Could not save the policy');
        shiftId = undefined;
        weeklyOffId = undefined;
        await assign(ruleId, input.departmentIds, input.employeeIds);
        return ruleId;
      } catch (err) {
        // Don't leave half a policy behind
        if (weeklyOffId) await deleteWeeklyOff(weeklyOffId).catch(() => undefined);
        if (shiftId) await deleteShift(shiftId).catch(() => undefined);
        throw err;
      }
    },
    onSuccess: () => showToast('Attendance policy created', 'success'),
    onError: (err) => showToast(errorMessage(err, 'Failed to create attendance policy'), 'error'),
    onSettled: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ rule, input }: { rule: IRule; input: AttendancePolicyInput }) => {
      await updateShift(rule.shift_id, input.shift);
      await updateWeeklyOff(rule.weekly_off_id, input.weeklyOff);
      await updateRule(rule.id, {
        ...input.rule,
        shift_id: rule.shift_id,
        weekly_off_id: rule.weekly_off_id,
      });
      if (input.removeDepartmentIds?.length) {
        await unassignRuleFromDepartments(rule.id, input.removeDepartmentIds);
      }
      if (input.removeEmployeeIds?.length) {
        await unassignRuleFromEmployees(rule.id, input.removeEmployeeIds);
      }
      await assign(rule.id, input.departmentIds, input.employeeIds);
      return rule.id;
    },
    onSuccess: () => showToast('Attendance policy updated', 'success'),
    onError: (err) => showToast(errorMessage(err, 'Failed to update attendance policy'), 'error'),
    onSettled: invalidate,
  });

  return {
    createPolicy: createMutation.mutateAsync,
    updatePolicy: updateMutation.mutateAsync,
    isSaving: createMutation.isPending || updateMutation.isPending,
  };
};
