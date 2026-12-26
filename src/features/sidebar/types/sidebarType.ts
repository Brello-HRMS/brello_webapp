export interface ApiMenuItem {
  label: string;
  icon: string | null;
  path?: string | null;
  /** Top-level items only; missing on servers without the menu layout */
  area?: string;
  actions: string[];
  children?: ApiMenuItem[];
}

export interface MenuApiResponse {
  success: boolean;
  data: ApiMenuItem[];
  timestamp: string;
}
