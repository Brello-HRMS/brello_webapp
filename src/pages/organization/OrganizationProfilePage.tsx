import React from 'react';
import { Loader2 } from 'lucide-react';

import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { OrgProfileHeader } from '../../features/organization/components/OrgProfileHeader/OrgProfileHeader';
import { OrgCompanyCard } from '../../features/organization/components/OrgCompanyCard/OrgCompanyCard';
import { OrgContactCard } from '../../features/organization/components/OrgContactCard/OrgContactCard';
import { OrgAddressCard } from '../../features/organization/components/OrgAddressCard/OrgAddressCard';
import { useOrgProfile, useOrgStats } from '../../features/organization/hooks';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';
import { getOrganizationId } from '../../utils/authUtils';

import styles from './OrganizationProfilePage.module.scss';

const OrganizationProfilePage: React.FC = () => {
  const orgId = getOrganizationId();

  const { data: profile, isLoading, isError, refetch } = useOrgProfile(orgId);
  const { data: stats } = useOrgStats(orgId);
  const { hasEditAccess } = useModuleAccess(ModuleCode.ORG_PROFILE);

  if (isLoading) {
    return (
      <div className={styles.center}>
        <Loader2 size={32} className={styles.spinner} aria-label="Loading" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <ErrorState title="Couldn't load the organisation profile" onRetry={() => void refetch()} />
    );
  }

  // The org name in the header is the page title; the read-only platform
  // details (ID, created on, employee count, billing) live in the header too.
  return (
    <div className={styles.container}>
      <OrgProfileHeader profile={profile} stats={stats} canEdit={hasEditAccess} />

      <div className={styles.grid}>
        <div className={styles.col}>
          <OrgCompanyCard profile={profile} canEdit={hasEditAccess} />
        </div>
        <div className={styles.col}>
          <OrgContactCard profile={profile} canEdit={hasEditAccess} />
          <OrgAddressCard profile={profile} canEdit={hasEditAccess} />
        </div>
      </div>
    </div>
  );
};

export default OrganizationProfilePage;
