import type { ComponentType, ReactNode } from 'react';
import type { ModuleCode } from '../../../../enum/modules';
import type { SortOrder, Status } from '../../../../types/common';

/**
 * Departments and designations are both simple "master" records: a name, a
 * code, a status and a set of member employees. One list page and one detail
 * page serve both, so their pagination, permissions and deactivate rules
 * cannot drift apart again.
 */
export interface MasterRecord {
  id: string;
  code: string;
  status: Status | string;
}

export interface MasterListQuery {
  search: string;
  status?: Status;
  sortBy: string;
  sortOrder: SortOrder;
  pageIndex: number;
  pageSize: number;
}

export interface MasterListResult<T> {
  items: T[];
  total: number;
  pageCount: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

interface MutationLike<TVars> {
  mutate: (vars: TVars, options?: { onSuccess?: () => void }) => void;
  isPending: boolean;
}

export interface MasterFormModalProps<T> {
  open: boolean;
  onClose: () => void;
  item: T | null;
}

export interface MasterConfig<T extends MasterRecord> {
  /** Lower-case singular, e.g. "department" */
  noun: string;
  /** Lower-case plural, e.g. "departments" */
  plural: string;
  /** List route; the detail route is `${basePath}/:id` */
  basePath: string;
  moduleCode: ModuleCode;
  /** API field to sort by name ("name" / "title") */
  nameField: string;
  /** Employee list filter for members */
  memberFilter: 'departmentId' | 'designationId';
  emptyImage: string;
  getName: (item: T) => string;
  renderIcon: (item: T) => ReactNode;
  getMemberAvatars?: (item: T) => string[];
  /** Extra table columns shown after the name, e.g. the designation's department */
  extraColumns?: Array<{ id: string; header: string; cell: (item: T) => ReactNode }>;
  useList: (query: MasterListQuery) => MasterListResult<T>;
  useItem: (id: string | undefined) => {
    data: T | undefined;
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
  };
  /** Every record matching the current filters, for "Export all" */
  fetchAll: (query: MasterListQuery) => Promise<T[]>;
  toExportRow: (item: T) => Record<string, unknown>;
  useUpdate: () => MutationLike<{ id: string; params: { status: Status } }>;
  useDelete: () => MutationLike<string>;
  FormModal: ComponentType<MasterFormModalProps<T>>;
}
