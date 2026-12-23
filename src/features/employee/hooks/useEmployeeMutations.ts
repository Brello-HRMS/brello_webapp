import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addEducation,
  addExperience,
  deleteEducationItem,
  deleteEmployeeAsset,
  deleteEmployeeDocument,
  deleteExperienceItem,
  finalizeOnboarding,
  linkDocuments,
  updateEducationItem,
  updateEmploymentDetails,
  updateExperienceItem,
  updatePayrollDetails,
  updatePersonalDetails,
  updateSystemAccess,
  uploadEmployeePhoto,
} from '../api/employee';
import { showToast } from '../../ToastFeature/ShowToast';
import { apiErrorMessage } from '../utils/apiErrorMessage';

import type {
  EducationDto,
  EmploymentDetailsDto,
  ExperienceDto,
  PayrollDetailsDto,
  SystemAccessDto,
} from '../types/employeeType';

/**
 * Every edit an admin can make on an employee's profile. Each one refreshes
 * the profile and the directory, and reports success or the server's error.
 */
export const useEmployeeMutations = (employeeId: string) => {
  const queryClient = useQueryClient();

  const make = <TVars>(
    fn: (vars: TVars) => Promise<unknown>,
    success: string,
    failure: string,
  ) => ({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employee', employeeId] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      showToast(success, 'success');
    },
    onError: (err: unknown) => showToast(apiErrorMessage(err, failure), 'error'),
  });

  return {
    updateJob: useMutation(
      make(
        (data: EmploymentDetailsDto) => updateEmploymentDetails(employeeId, data),
        'Job details saved',
        "Couldn't save job details",
      ),
    ),
    updatePersonal: useMutation(
      make(
        (data: Record<string, string | undefined>) => updatePersonalDetails(employeeId, data),
        'Personal details saved',
        "Couldn't save personal details",
      ),
    ),
    uploadPhoto: useMutation(
      make(
        (file: File) => uploadEmployeePhoto(employeeId, file),
        'Photo updated',
        "Couldn't upload the photo",
      ),
    ),
    updatePayroll: useMutation(
      make(
        (data: PayrollDetailsDto) => updatePayrollDetails(employeeId, data),
        'Payroll details saved',
        "Couldn't save payroll details",
      ),
    ),
    updateAccess: useMutation(
      make(
        (data: SystemAccessDto) => updateSystemAccess(employeeId, data),
        'Access updated',
        "Couldn't update access",
      ),
    ),
    addEducation: useMutation(
      make(
        (data: EducationDto) => addEducation(employeeId, data),
        'Education added',
        "Couldn't add education",
      ),
    ),
    updateEducation: useMutation(
      make(
        ({ itemId, data }: { itemId: string; data: EducationDto }) =>
          updateEducationItem(employeeId, itemId, data),
        'Education saved',
        "Couldn't save education",
      ),
    ),
    deleteEducation: useMutation(
      make(
        (itemId: string) => deleteEducationItem(employeeId, itemId),
        'Education removed',
        "Couldn't remove education",
      ),
    ),
    addExperience: useMutation(
      make(
        (data: ExperienceDto) => addExperience(employeeId, data),
        'Experience added',
        "Couldn't add experience",
      ),
    ),
    updateExperience: useMutation(
      make(
        ({ itemId, data }: { itemId: string; data: ExperienceDto }) =>
          updateExperienceItem(employeeId, itemId, data),
        'Experience saved',
        "Couldn't save experience",
      ),
    ),
    deleteExperience: useMutation(
      make(
        (itemId: string) => deleteExperienceItem(employeeId, itemId),
        'Experience removed',
        "Couldn't remove experience",
      ),
    ),
    linkDocuments: useMutation(
      make(
        (documents: Array<{ name: string; docId: string; category: string }>) =>
          linkDocuments(employeeId, { documents }),
        'Document added',
        "Couldn't add the document",
      ),
    ),
    deleteDocument: useMutation(
      make(
        (docId: string) => deleteEmployeeDocument(employeeId, docId),
        'Document removed',
        "Couldn't remove the document",
      ),
    ),
    deleteAsset: useMutation(
      make(
        (assetId: string) => deleteEmployeeAsset(employeeId, assetId),
        'Asset removed',
        "Couldn't remove the asset",
      ),
    ),
    sendInvite: useMutation(
      make<void>(() => finalizeOnboarding(employeeId), 'Invite sent', "Couldn't send the invite"),
    ),
  };
};
