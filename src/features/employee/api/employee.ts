/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiClient } from '../../../lib/axios';
import { envVars } from '../../../utils/envVars';
import { getEnterpriseId, getOrganizationId } from '../../../utils/authUtils';
import { uploadDocumentData, uploadDocumentUrl } from '../../../api/documents';

import type {
  GetEmployeesParams,
  GetEmployeesResponse,
  GetEmployeeDetailResponse,
  CreateEmployeeDto,
  EmploymentDetailsDto,
  PayrollDetailsDto,
  SystemAccessDto,
  EducationDto,
  ExperienceDto,
  MapUsersPayload,
  UnmapUserPayload,
} from '../types/employeeType';

export const getEmployees = async (params?: GetEmployeesParams): Promise<GetEmployeesResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/employees`, { params });
};

/** The API caps a page at 200 rows. */
export const MAX_PAGE_SIZE = 200;

/** Every employee matching the filters, fetched 200 at a time (for exports). */
export const getAllEmployees = async (
  params: Omit<GetEmployeesParams, 'page' | 'limit'> = {},
): Promise<GetEmployeesResponse['data']['data']> => {
  const all: GetEmployeesResponse['data']['data'] = [];
  for (let page = 1; ; page += 1) {
    const res = await getEmployees({ ...params, page, limit: MAX_PAGE_SIZE });
    const rows = res?.data?.data ?? [];
    all.push(...rows);
    const totalPages = res?.data?.meta?.totalPages ?? 1;
    if (rows.length < MAX_PAGE_SIZE || page >= totalPages) return all;
  }
};

export const getEmployeeById = async (id: string): Promise<GetEmployeeDetailResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/employees/${id}`);
};

export const getMyProfile = async (): Promise<GetEmployeeDetailResponse> => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/employees/me`);
};

export const updateMyPersonalDetails = async (data: any) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/me/personal`, data);
};

export const uploadMyPhoto = async (
  file: File,
): Promise<{ success: boolean; data: { avatar: string | null }; timestamp?: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/me/photo`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const addMyEmergencyContact = async (data: {
  name: string;
  email?: string;
  phone: string;
  relation: string;
}) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/me/emergency-contact`, data);
};

export const updateMyEmergencyContact = async (
  contactId: string,
  data: { name?: string; email?: string; phone?: string; relation?: string },
) => {
  return apiClient.patch(
    `${envVars.BRELLO_BASE_API}/employees/me/emergency-contact/${contactId}`,
    data,
  );
};

export const deleteMyEmergencyContact = async (contactId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/me/emergency-contact/${contactId}`);
};

export const linkMyDocuments = async (data: { documents: any[] }) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/me/documents`, data);
};

export const deleteMyDocument = async (docId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/me/documents/${docId}`);
};

export const addMyEducation = async (data: EducationDto) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/me/education`, data);
};

export const deleteMyEducation = async (eduId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/me/education/${eduId}`);
};

export const updateMyEducation = async (eduId: string, data: EducationDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/me/education/${eduId}`, data);
};

export const updateMyExperience = async (expId: string, data: ExperienceDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/me/experience/${expId}`, data);
};

export const addMyExperience = async (data: ExperienceDto) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/me/experience`, data);
};

export const deleteMyExperience = async (expId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/me/experience/${expId}`);
};

export const createEmployee = async (data: CreateEmployeeDto) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees`, data);
};

export const updateEmploymentDetails = async (id: string, data: EmploymentDetailsDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/employment`, data);
};

export const updatePayrollDetails = async (id: string, data: PayrollDetailsDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/payroll`, data);
};

export const updateSystemAccess = async (id: string, data: SystemAccessDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/system-access`, data);
};

export const addEducation = async (id: string, data: EducationDto) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/${id}/education`, data);
};

export const addExperience = async (id: string, data: ExperienceDto) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/${id}/experience`, data);
};

export const finalizeOnboarding = async (id: string) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/${id}/onboard`, {});
};

export const linkDocuments = async (id: string, data: { documents: any[] }) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/${id}/documents`, data);
};

/** Admin: remove a document from an employee's profile. */
export const deleteEmployeeDocument = async (id: string, docId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/${id}/documents/${docId}`);
};

/** Admin: take an asset off an employee's profile. */
export const deleteEmployeeAsset = async (id: string, assetId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/${id}/assets/${assetId}`);
};

export const updatePersonalDetails = async (id: string, data: any) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/personal`, data);
};

export const updateEducationItem = async (id: string, eduId: string, data: EducationDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/education/${eduId}`, data);
};

export const deleteEducationItem = async (id: string, eduId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/${id}/education/${eduId}`);
};

export const updateExperienceItem = async (id: string, expId: string, data: ExperienceDto) => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/employees/${id}/experience/${expId}`, data);
};

export const deleteExperienceItem = async (id: string, expId: string) => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/${id}/experience/${expId}`);
};

export const getEmployeeDropdown = async () => {
  return apiClient.get(`${envVars.BRELLO_BASE_API}/employees/dropdown`);
};

export const uploadEmployeePhoto = async (
  id: string,
  file: File,
): Promise<{ success: boolean; data: { avatar: string | null }; timestamp?: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  return apiClient.post(`${envVars.BRELLO_BASE_API}/employees/${id}/photo`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const getUploadUrl = async (data: {
  folderType: string;
  enterpriseId?: string;
  organizationId?: string;
  employeeId: string;
  originalName: string;
  mimeType: string;
  size: number;
}) => {
  return apiClient.post(`${envVars.BRELLO_BASE_API}/documents/upload-url`, data);
};

/**
 * Uploads a file to document storage and returns its document id, ready to be
 * linked to a profile. Pass employeeId when an admin uploads for someone else.
 */
export const uploadEmployeeFile = async (file: File, employeeId?: string): Promise<string> => {
  const meta = {
    folderType: 'EMPLOYEE_DOCUMENT',
    originalName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
  };
  const res: any = employeeId
    ? await getUploadUrl({
        ...meta,
        employeeId,
        enterpriseId: getEnterpriseId(),
        organizationId: getOrganizationId(),
      })
    : await uploadDocumentUrl(meta);
  const documentId: string | undefined = res?.data?.documentId;
  if (!documentId) throw new Error("Couldn't start the upload");
  await uploadDocumentData(documentId, file);
  return documentId;
};

export const mapUsers = async (payload: MapUsersPayload): Promise<void> => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/users/map`, payload);
};

export const unmapUsers = async (payload: UnmapUserPayload): Promise<void> => {
  return apiClient.patch(`${envVars.BRELLO_BASE_API}/users/unmap`, payload);
};

export const deleteEmployee = async (id: string): Promise<{ success: boolean }> => {
  return apiClient.delete(`${envVars.BRELLO_BASE_API}/employees/${id}`);
};
