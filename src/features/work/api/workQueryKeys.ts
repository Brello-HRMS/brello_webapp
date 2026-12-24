export const workKeys = {
  all: ['work'] as const,
  projects: () => [...workKeys.all, 'projects'] as const,
  myFocus: () => [...workKeys.all, 'my-focus'] as const,
  board: (projectId: string) => [...workKeys.all, 'board', projectId] as const,
  task: (taskId: string) => [...workKeys.all, 'task', taskId] as const,
  attachments: (taskId: string) => [...workKeys.all, 'task', taskId, 'attachments'] as const,
  timeLogs: (taskId: string) => [...workKeys.all, 'task', taskId, 'time-logs'] as const,
  sprints: (projectId: string) => [...workKeys.all, 'sprints', projectId] as const,
  links: (projectId: string) => [...workKeys.all, 'links', projectId] as const,
  automations: (projectId: string) => [...workKeys.all, 'automations', projectId] as const,
  pages: (projectId: string) => [...workKeys.all, 'pages', projectId] as const,
  insights: (projectId: string) => [...workKeys.all, 'insights', projectId] as const,
  filters: (projectId: string) => [...workKeys.all, 'filters', projectId] as const,
  templates: (projectId: string) => [...workKeys.all, 'templates', projectId] as const,
  preferences: (projectId: string) => [...workKeys.all, 'preferences', projectId] as const,
  customizationUsage: (projectId: string) =>
    [...workKeys.all, 'customization-usage', projectId] as const,
  clientProjects: () => [...workKeys.all, 'client-projects'] as const,
  keyCheck: (key: string, projectId?: string) =>
    [...workKeys.all, 'key-check', key, projectId ?? ''] as const,
  taskByKey: (key: string) => [...workKeys.all, 'task-by-key', key] as const,
};
