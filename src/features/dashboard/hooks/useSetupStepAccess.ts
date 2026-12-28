import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';

import type { SetupStepKey } from '../config/setupSteps';

/**
 * Which setup steps the signed-in person may open. A step they cannot open
 * (e.g. payroll settings for HR) is not shown as theirs to do.
 */
export function useSetupStepAccess(): Record<SetupStepKey, boolean> {
  const departments = useModuleAccess(ModuleCode.ORG_DEPARTMENTS).hasViewAccess;
  const designations = useModuleAccess(ModuleCode.ORG_DESIGNATIONS).hasViewAccess;
  const policies = useModuleAccess(ModuleCode.ORG_POLICIES).hasViewAccess;
  const payroll = useModuleAccess(ModuleCode.ORG_PAYROLL).hasViewAccess;
  const leave = useModuleAccess(ModuleCode.LEAVE_SETUP).hasViewAccess;
  const attendance = useModuleAccess(ModuleCode.ATTENDANCE_SETUP).hasViewAccess;
  const employees = useModuleAccess(ModuleCode.EMP_DIRECTORY).hasViewAccess;

  return {
    DEPARTMENTS: departments,
    DESIGNATIONS: designations,
    COMPANY_POLICIES: policies,
    PAYROLL: payroll,
    LEAVE: leave,
    ATTENDANCE: attendance,
    EMPLOYEES: employees,
  };
}
