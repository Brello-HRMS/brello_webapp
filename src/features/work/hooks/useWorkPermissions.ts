import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';

/**
 * UI-level gating for the WORK app.
 *
 * Mirrors the server: every /work route requires the matching WORK_BOARD
 * action (view / create / update-or-edit / delete). This only hides controls;
 * the API is what enforces it.
 */
export const useWorkPermissions = () => {
  const access = useModuleAccess(ModuleCode.WORK_BOARD);
  return {
    isLoading: access.isLoading,
    canCreate: access.hasCreateAccess,
    canEdit: access.hasEditAccess,
    canDelete: access.hasDeleteAccess,
  };
};
