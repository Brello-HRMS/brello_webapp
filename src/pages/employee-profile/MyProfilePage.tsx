import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { getMyProfile } from '../../features/employee/api/employee';
import {
  MY_PROFILE_QUERY_KEY,
  useMyProfileMutations,
} from '../../features/employee/hooks/useMyProfileMutations';
import { EmployeeDetailHeader } from '../../features/employee/components/EmployeeDetail/EmployeeDetailHeader/EmployeeDetailHeader';
import { JobDetailsCard } from '../../features/employee/components/EmployeeDetail/JobDetailsCard/JobDetailsCard';
import { PersonalInfoCard } from '../../features/employee/components/EmployeeDetail/PersonalInfoCard/PersonalInfoCard';
import { PayrollSummaryCard } from '../../features/employee/components/EmployeeDetail/PayrollSummaryCard/PayrollSummaryCard';
import { EducationSection } from '../../features/employee/components/ProfileSections/EducationSection';
import { ExperienceSection } from '../../features/employee/components/ProfileSections/ExperienceSection';
import { DocumentsSection } from '../../features/employee/components/ProfileSections/DocumentsSection';
import { EmergencyContactsSection } from '../../features/employee/components/ProfileSections/EmergencyContactsSection';
import { SectionCard } from '../../features/employee/components/ProfileSections/SectionCard';
import sectionStyles from '../../features/employee/components/ProfileSections/ProfileSections.module.scss';

import styles from './MyProfilePage.module.scss';

/**
 * The signed-in person's profile. Same cards as the admin view; people can edit
 * their personal details, background and documents, while job and payroll are read-only.
 */
const MyProfilePage: React.FC = () => {
  const m = useMyProfileMutations();
  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: MY_PROFILE_QUERY_KEY,
    queryFn: () => getMyProfile(),
  });

  const detail = response?.data;

  return (
    <div className={styles.page}>
      <PageHeader title="My profile" subtitle="Your details as your company sees them" />

      {isLoading && (
        <div className={styles.columns} aria-busy="true" aria-label="Loading profile">
          <div className={styles.column}>
            <div className={styles.skeletonCard} style={{ height: '11rem' }} />
            <div className={styles.skeletonCard} style={{ height: '16rem' }} />
          </div>
          <div className={styles.column}>
            <div className={styles.skeletonCard} style={{ height: '20rem' }} />
          </div>
        </div>
      )}

      {!isLoading && (isError || !detail) && (
        <ErrorState title="Couldn't load your profile" onRetry={() => void refetch()} />
      )}

      {!isLoading && detail && (
        <>
          <EmployeeDetailHeader
            employee={detail}
            canEdit
            onUploadPhoto={(file) => m.uploadPhoto.mutateAsync(file)}
          />

          <div className={styles.columns}>
            <div className={styles.column}>
              <JobDetailsCard employee={detail} canEdit={false} />
              <EducationSection
                items={detail.education ?? []}
                canEdit
                onAdd={(data) => m.addEducation.mutateAsync(data)}
                onUpdate={(itemId, data) => m.updateEducation.mutateAsync({ itemId, data })}
                onDelete={(itemId) => m.deleteEducation.mutateAsync(itemId)}
              />
              <ExperienceSection
                items={detail.experience ?? []}
                canEdit
                onAdd={(data) => m.addExperience.mutateAsync(data)}
                onUpdate={(itemId, data) => m.updateExperience.mutateAsync({ itemId, data })}
                onDelete={(itemId) => m.deleteExperience.mutateAsync(itemId)}
              />
              <DocumentsSection
                documents={detail.documents ?? []}
                canUpload
                onUpload={(file, meta) => m.uploadDocument.mutateAsync({ file, ...meta })}
                onDelete={(docId) => m.deleteDocument.mutateAsync(docId)}
              />
            </div>

            <div className={styles.column}>
              <PersonalInfoCard
                employee={detail}
                canEdit
                onSave={(data) => m.updatePersonal.mutateAsync(data)}
              />
              <EmergencyContactsSection
                contacts={detail.emergencyContact ?? []}
                canEdit
                onAdd={(data) => m.addEmergencyContact.mutateAsync(data)}
                onUpdate={(itemId, data) => m.updateEmergencyContact.mutateAsync({ itemId, data })}
                onDelete={(itemId) => m.deleteEmergencyContact.mutateAsync(itemId)}
              />
              <PayrollSummaryCard employee={detail} />
              {detail.assets?.length > 0 && (
                <SectionCard title="Assigned assets">
                  <div className={sectionStyles.chips}>
                    {detail.assets.map((asset) => (
                      <span key={asset.id} className={sectionStyles.chip}>
                        <Package size={13} aria-hidden /> {asset.name}
                      </span>
                    ))}
                  </div>
                </SectionCard>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MyProfilePage;
