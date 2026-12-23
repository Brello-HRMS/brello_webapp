import { useNavigate } from 'react-router-dom';

import { PageHeader } from '../../components/common';
import { HierarchyView } from '../../features/company-structure/components/HierarchyView/HierarchyView';
import { useOrgTree } from '../../features/company-structure/hooks/useOrgTree';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './CompanyStructurePage.module.scss';

const CompanyStructurePage = () => {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useOrgTree();
  const roots = data ?? [];
  const { hasViewAccess: canOpenProfile } = useModuleAccess(ModuleCode.EMP_PROFILE_ADMIN);
  const { hasEditAccess: canEditEmployees } = useModuleAccess([
    ModuleCode.EMP_PROFILE_ADMIN,
    ModuleCode.EMP_DIRECTORY,
  ]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Company structure"
        subtitle="Who reports to whom. Select a person to see their team or change their manager."
      />
      <HierarchyView
        roots={roots}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
        canOpenProfile={canOpenProfile}
        canChangeManager={canEditEmployees}
        emptyTitle="No reporting structure yet"
        emptyDescription="Set a reporting manager on each employee to build the org chart."
        emptyAction={{ label: 'Go to employees', onClick: () => navigate('/employee/directory') }}
      />
    </div>
  );
};

export default CompanyStructurePage;
