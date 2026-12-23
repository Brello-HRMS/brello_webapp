import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import { ErrorState } from '../../../components/common/ErrorState/ErrorState';
import { useEmployeeDetail } from '../../../features/employee/hooks/useEmployeeDetail';
import { useOffboardingStatus } from '../../../features/employee/hooks/useOffboarding';
import { useEmployeeMutations } from '../../../features/employee/hooks/useEmployeeMutations';
import { uploadEmployeeFile } from '../../../features/employee/api/employee';
import {
  EmployeeDetailHeader,
  EmployeeDetailPageHeader,
} from '../../../features/employee/components/EmployeeDetail/EmployeeDetailHeader/EmployeeDetailHeader';
import { JobDetailsCard } from '../../../features/employee/components/EmployeeDetail/JobDetailsCard/JobDetailsCard';
import { AccessCard } from '../../../features/employee/components/EmployeeDetail/AccessCard/AccessCard';
import { PersonalInfoCard } from '../../../features/employee/components/EmployeeDetail/PersonalInfoCard/PersonalInfoCard';
import { PayrollSummaryCard } from '../../../features/employee/components/EmployeeDetail/PayrollSummaryCard/PayrollSummaryCard';
import { LeaveBalanceCard } from '../../../features/employee/components/EmployeeDetail/LeaveBalanceCard/LeaveBalanceCard';
import {
  HoursLoggedMockCard,
  AttendanceCalendarMockCard,
} from '../../../features/employee/components/EmployeeDetail/AttendanceMockCard/AttendanceMockCard';
import { EducationSection } from '../../../features/employee/components/ProfileSections/EducationSection';
import { ExperienceSection } from '../../../features/employee/components/ProfileSections/ExperienceSection';
import { DocumentsSection } from '../../../features/employee/components/ProfileSections/DocumentsSection';
import { OffboardedEmployeeProfile } from '../../../features/employee/components/OffboardedEmployeeDetail/OffboardedEmployeeProfile';
import {
  InitiateOffboardingModal,
  OffboardingCaptureFlow,
} from '../../../features/employee/components/EmployeeDetail/OffboardingModals';
import { useBreadcrumbLabel } from '../../../hooks/useBreadcrumbLabel';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import { apiErrorMessage } from '../../../features/employee/utils/apiErrorMessage';
import { EntityActivity } from '../../../features/audit/components/EntityActivity';

import styles from './EmployeeProfilePage.module.scss';

const EmployeeProfilePage = () => {
  const { id } = useParams<{ id: string }>();

  const { data: response, isLoading: isEmpLoading, isError, refetch } = useEmployeeDetail(id);
  const { data: offboardingStatus, isLoading: isOffStatusLoading } = useOffboardingStatus(id);
  const { hasEditAccess: canEdit, hasDeleteAccess: canDelete } = useModuleAccess([
    ModuleCode.EMP_PROFILE_ADMIN,
    ModuleCode.EMP_DIRECTORY,
  ]);
  const mutations = useEmployeeMutations(id ?? '');

  const [isConfirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isCaptureModalOpen, setCaptureModalOpen] = useState(false);
  const [effectiveImmediately, setEffectiveImmediately] = useState(false);
  // Bumped by the header's "Edit" button to open the job details editor
  const [editSignal, setEditSignal] = useState(0);

  const employee = response?.data;
  useBreadcrumbLabel(
    id,
    employee ? `${employee.firstName ?? ''} ${employee.lastName ?? ''}` : null,
  );
  const isLoading = isEmpLoading || isOffStatusLoading;

  const isExited = offboardingStatus
    ? new Date(offboardingStatus.last_working_day).getTime() <= new Date().getTime()
    : false;

  const uploadDocument = async (file: File, meta: { name: string; category: string }) => {
    if (!id) return;
    let docId: string;
    try {
      docId = await uploadEmployeeFile(file, id);
    } catch (err) {
      showToast(apiErrorMessage(err, "Couldn't upload the document"), 'error');
      throw err;
    }
    // Reports its own success or error
    await mutations.linkDocuments.mutateAsync([
      { name: meta.name || file.name, docId, category: meta.category },
    ]);
  };

  return (
    <div className={styles.container}>
      <Link to="/employee/directory" className={styles.backLink}>
        <ArrowLeft size={16} aria-hidden />
        Employees
      </Link>

      {isLoading && (
        <div className={styles.profileZone} aria-busy="true" aria-label="Loading profile">
          <div className={styles.profileLeft}>
            <div className={styles.skeletonCard} style={{ height: '11rem' }} />
            <div className={styles.skeletonCard} style={{ height: '12.5rem' }} />
          </div>
          <div className={styles.profileRight}>
            <div className={styles.skeletonCard} style={{ height: '12.5rem' }} />
            <div className={styles.skeletonCard} style={{ height: '11rem' }} />
          </div>
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState
          title="Couldn't load this employee"
          description="They may have been removed, or the connection dropped."
          onRetry={() => void refetch()}
        >
          <Link to="/employee/directory" className={styles.backLink}>
            Go to employees
          </Link>
        </ErrorState>
      )}

      {employee && !isLoading && (
        <>
          <EmployeeDetailPageHeader
            employee={employee}
            onEdit={canEdit && !offboardingStatus ? () => setEditSignal((n) => n + 1) : undefined}
            onSendInvite={
              canEdit && !offboardingStatus ? () => mutations.sendInvite.mutate() : undefined
            }
            isSendingInvite={mutations.sendInvite.isPending}
            onOffboardClick={
              canEdit && !offboardingStatus ? () => setConfirmModalOpen(true) : undefined
            }
          />

          {offboardingStatus ? (
            <OffboardedEmployeeProfile
              employee={employee}
              offboardingStatus={offboardingStatus}
              employeeExited={isExited}
            />
          ) : (
            <>
              <div className={styles.profileZone}>
                <div className={styles.profileLeft}>
                  <EmployeeDetailHeader employee={employee} canEdit={canEdit} />
                  <HoursLoggedMockCard employeeId={employee.id} />
                </div>
                <div className={styles.profileRight}>
                  <LeaveBalanceCard employeeId={employee.id} />
                  <AttendanceCalendarMockCard employeeId={employee.id} />
                </div>
              </div>

              <div className={styles.detailsZone}>
                <div className={styles.detailsLeft}>
                  <JobDetailsCard employee={employee} canEdit={canEdit} editSignal={editSignal} />
                  <EducationSection
                    items={employee.education ?? []}
                    canEdit={canEdit}
                    onAdd={(data) => mutations.addEducation.mutateAsync(data)}
                    onUpdate={(itemId, data) =>
                      mutations.updateEducation.mutateAsync({ itemId, data })
                    }
                    onDelete={(itemId) => mutations.deleteEducation.mutateAsync(itemId)}
                  />
                  <ExperienceSection
                    items={employee.experience ?? []}
                    canEdit={canEdit}
                    onAdd={(data) => mutations.addExperience.mutateAsync(data)}
                    onUpdate={(itemId, data) =>
                      mutations.updateExperience.mutateAsync({ itemId, data })
                    }
                    onDelete={(itemId) => mutations.deleteExperience.mutateAsync(itemId)}
                  />
                  <DocumentsSection
                    documents={employee.documents ?? []}
                    canUpload={canEdit}
                    onUpload={uploadDocument}
                    onDelete={
                      canDelete ? (docId) => mutations.deleteDocument.mutateAsync(docId) : undefined
                    }
                  />
                </div>
                <div className={styles.detailsRight}>
                  <PersonalInfoCard employee={employee} canEdit={canEdit} />
                  <PayrollSummaryCard employee={employee} canEdit={canEdit} />
                  <AccessCard employee={employee} canEdit={canEdit} canDelete={canDelete} />
                  <EntityActivity entityType="employee" entityId={employee.id} />
                </div>
              </div>
            </>
          )}

          <InitiateOffboardingModal
            isOpen={isConfirmModalOpen}
            onClose={() => setConfirmModalOpen(false)}
            onProceed={(isImmediate) => {
              setEffectiveImmediately(isImmediate);
              setConfirmModalOpen(false);
              setCaptureModalOpen(true);
            }}
          />

          <OffboardingCaptureFlow
            employee={employee}
            isOpen={isCaptureModalOpen}
            onClose={() => setCaptureModalOpen(false)}
            effectiveImmediately={effectiveImmediately}
          />
        </>
      )}
    </div>
  );
};

export default EmployeeProfilePage;
