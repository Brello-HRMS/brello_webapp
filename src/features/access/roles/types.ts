export interface Role {
  id: string;
  name: string;
  description: string;
  app_id?: string;
  is_system_role?: boolean;
  updated_at?: string;
  created_at?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface CreateRoleInput {
  name: string;
  description: string;
  app_id?: string;
}

export interface RolesResponse {
  data: Role[];
  message: string;
  status: string;
}
