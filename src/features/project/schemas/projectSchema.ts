import * as z from 'zod';

import { ProjectStatus, ProjectPriority, ProjectType } from '../types/projectType';

export const projectStatusSchema = z.nativeEnum(ProjectStatus);

export const projectPrioritySchema = z.nativeEnum(ProjectPriority);

export const projectTypeSchema = z.nativeEnum(ProjectType);

export const projectSchema = z
  .object({
    name: z.string().trim().min(1, 'Project name is required'),
    project_type: projectTypeSchema,
    project_status: projectStatusSchema,
    priority: projectPrioritySchema,
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    description: z.string().optional(),
    team: z
      .array(
        z.object({
          user_id: z.string(),
          role: z.string().trim().min(1, 'Role is required'),
          is_lead: z.boolean().optional(),
        }),
      )
      .optional(),
    contracts: z
      .array(
        z.object({
          name: z.string(),
          file: z.any(),
          documentId: z.string().optional(),
        }),
      )
      .optional(),
  })
  .refine(
    (data) => {
      if (!data.start_date || !data.end_date) return true;
      return data.end_date.slice(0, 10) >= data.start_date.slice(0, 10);
    },
    {
      message: 'End date must be on or after start date',
      path: ['end_date'],
    },
  );

export type ProjectFormData = z.infer<typeof projectSchema>;
