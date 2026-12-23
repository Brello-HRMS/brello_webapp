import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addMyEducation,
  addMyEmergencyContact,
  addMyExperience,
  deleteMyDocument,
  deleteMyEmergencyContact,
  deleteMyEducation,
  deleteMyExperience,
  linkMyDocuments,
  updateMyEducation,
  updateMyEmergencyContact,
  updateMyExperience,
  updateMyPersonalDetails,
  uploadEmployeeFile,
  uploadMyPhoto,
} from '../api/employee';
import { showToast } from '../../ToastFeature/ShowToast';
import { apiErrorMessage } from '../utils/apiErrorMessage';

import type { EducationDto, ExperienceDto } from '../types/employeeType';

export const MY_PROFILE_QUERY_KEY = ['employee', 'me', 'profile'];

/** Every change people can make to their own profile. Each refreshes the profile and toasts. */
export const useMyProfileMutations = () => {
  const queryClient = useQueryClient();

  const make = <TVars>(
    fn: (vars: TVars) => Promise<unknown>,
    success: string,
    failure: string,
  ) => ({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_PROFILE_QUERY_KEY });
      showToast(success, 'success');
    },
    onError: (err: unknown) => showToast(apiErrorMessage(err, failure), 'error'),
  });

  return {
    updatePersonal: useMutation(
      make(
        (data: Record<string, string | undefined>) => updateMyPersonalDetails(data),
        'Personal details saved',
        "Couldn't save personal details",
      ),
    ),
    uploadPhoto: useMutation(
      make((file: File) => uploadMyPhoto(file), 'Photo updated', "Couldn't upload the photo"),
    ),
    addEmergencyContact: useMutation(
      make(
        (data: { name: string; relation: string; phone: string; email?: string }) =>
          addMyEmergencyContact(data),
        'Emergency contact added',
        "Couldn't add the contact",
      ),
    ),
    updateEmergencyContact: useMutation(
      make(
        ({
          itemId,
          data,
        }: {
          itemId: string;
          data: { name: string; relation: string; phone: string; email?: string };
        }) => updateMyEmergencyContact(itemId, data),
        'Emergency contact saved',
        "Couldn't save the contact",
      ),
    ),
    deleteEmergencyContact: useMutation(
      make(
        (itemId: string) => deleteMyEmergencyContact(itemId),
        'Emergency contact removed',
        "Couldn't remove the contact",
      ),
    ),
    addEducation: useMutation(
      make(
        (data: EducationDto) => addMyEducation(data),
        'Education added',
        "Couldn't add education",
      ),
    ),
    updateEducation: useMutation(
      make(
        ({ itemId, data }: { itemId: string; data: EducationDto }) =>
          updateMyEducation(itemId, data),
        'Education saved',
        "Couldn't save education",
      ),
    ),
    deleteEducation: useMutation(
      make(
        (itemId: string) => deleteMyEducation(itemId),
        'Education removed',
        "Couldn't remove education",
      ),
    ),
    addExperience: useMutation(
      make(
        (data: ExperienceDto) => addMyExperience(data),
        'Experience added',
        "Couldn't add experience",
      ),
    ),
    updateExperience: useMutation(
      make(
        ({ itemId, data }: { itemId: string; data: ExperienceDto }) =>
          updateMyExperience(itemId, data),
        'Experience saved',
        "Couldn't save experience",
      ),
    ),
    deleteExperience: useMutation(
      make(
        (itemId: string) => deleteMyExperience(itemId),
        'Experience removed',
        "Couldn't remove experience",
      ),
    ),
    uploadDocument: useMutation(
      make(
        async ({ file, name, category }: { file: File; name: string; category: string }) => {
          const docId = await uploadEmployeeFile(file);
          return linkMyDocuments({ documents: [{ name: name || file.name, docId, category }] });
        },
        'Document added',
        "Couldn't upload the document",
      ),
    ),
    deleteDocument: useMutation(
      make(
        (docId: string) => deleteMyDocument(docId),
        'Document removed',
        "Couldn't remove the document",
      ),
    ),
  };
};
