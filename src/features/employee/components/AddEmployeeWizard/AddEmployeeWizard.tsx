import React from 'react';

import { QuickAddEmployee, type QuickAddPrefill } from '../QuickAddEmployee/QuickAddEmployee';

interface AddEmployeeWizardProps {
  open: boolean;
  onClose: () => void;
  /** Prefill (e.g. from an accepted offer) */
  prefillData?: QuickAddPrefill;
  /** Prefilled fields shown read-only (e.g. name locked to the accepted offer) */
  lockedFields?: string[];
  /** Fired with the new employee's id as soon as it is created */
  onEmployeeCreated?: (employeeId: string) => void;
}

/**
 * Kept for existing callers (the offer → employee sync). Adding an employee
 * is now the single "Quick add" screen; everything else is edited on the
 * employee's profile.
 */
export const AddEmployeeWizard: React.FC<AddEmployeeWizardProps> = ({
  open,
  onClose,
  prefillData,
  lockedFields,
  onEmployeeCreated,
}) => {
  if (!open) return null;
  return (
    <QuickAddEmployee
      open
      onClose={onClose}
      prefill={prefillData}
      lockedFields={lockedFields}
      onCreated={onEmployeeCreated}
    />
  );
};
