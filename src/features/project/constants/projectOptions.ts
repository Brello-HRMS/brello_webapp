import { ProjectStatus, ProjectPriority, ProjectType } from '../types/projectType';

export const TYPE_OPTIONS = [
  { label: 'Internal', value: ProjectType.INTERNAL },
  { label: 'Client', value: ProjectType.CLIENT },
  { label: 'Other', value: ProjectType.OTHER },
];

export const STATUS_OPTIONS = [
  { label: 'Draft', value: ProjectStatus.DRAFT },
  { label: 'Active', value: ProjectStatus.ACTIVE },
  { label: 'On Hold', value: ProjectStatus.ON_HOLD },
  { label: 'Completed', value: ProjectStatus.COMPLETED },
];

export const PRIORITY_OPTIONS = [
  { label: 'Low', value: ProjectPriority.LOW },
  { label: 'Medium', value: ProjectPriority.MEDIUM },
  { label: 'High', value: ProjectPriority.HIGH },
];
