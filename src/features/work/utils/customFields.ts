import type { WorkCustomField } from '../types/workTypes';

/** Read-only display used on cards and in the list view */
export const formatCustomValue = (field: WorkCustomField, value: unknown): string => {
  if (value === undefined || value === null || value === '') return '';
  if (field.field_type === 'BOOLEAN') return value === true ? field.label : '';
  if (field.field_type === 'SELECT') {
    return field.options.find((o) => o.value === String(value))?.label ?? String(value);
  }
  if (field.field_type === 'MULTI_SELECT' && Array.isArray(value)) {
    return value
      .map((v) => field.options.find((o) => o.value === v)?.label ?? String(v))
      .join(', ');
  }
  return String(value);
};
