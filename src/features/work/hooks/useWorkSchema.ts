import { createContext, useContext } from 'react';

import { buildWorkSchema, type WorkSchema } from '../utils/workSchema';

/** The project's task types and priorities; defaults outside a provider */
export const WorkSchemaContext = createContext<WorkSchema>(buildWorkSchema(null));

export const useWorkSchema = () => useContext(WorkSchemaContext);
