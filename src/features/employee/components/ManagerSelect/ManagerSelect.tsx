import React, { useMemo } from 'react';

import { Select } from '../../../../components/common';
import { useEmployeeDropdown } from '../../hooks/useEmployeeDropdown';

const NO_MANAGER = 'none';

interface ManagerSelectProps {
  /** Selected manager id; '' means "No manager" */
  value: string;
  onChange: (managerId: string) => void;
  /** People who can't be picked, e.g. the employee and everyone reporting to them */
  excludeIds?: string[];
  label?: string;
  error?: string;
  disabled?: boolean;
}

/** Reporting manager picker. "No manager" is always offered (e.g. for the CEO). */
export const ManagerSelect: React.FC<ManagerSelectProps> = ({
  value,
  onChange,
  excludeIds = [],
  label = 'Reporting manager',
  error,
  disabled,
}) => {
  const { data, isLoading } = useEmployeeDropdown();

  const options = useMemo(() => {
    const excluded = new Set(excludeIds);
    const people = (
      (Array.isArray(data?.data) ? data.data : []) as Array<{ id: string; name: string }>
    )
      .filter((e) => !excluded.has(e.id))
      .map((e) => ({ label: e.name, value: e.id }));
    return [{ label: 'No manager', value: NO_MANAGER }, ...people];
  }, [data, excludeIds]);

  return (
    <Select
      label={label}
      options={options}
      value={value || NO_MANAGER}
      onChange={(v) => onChange(v === NO_MANAGER ? '' : String(v))}
      placeholder={isLoading ? 'Loading…' : 'Select manager'}
      error={error}
      disabled={disabled}
    />
  );
};
