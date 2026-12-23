import React, { useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { Loader } from '../../components/common/Loader/Loader';
import { getMyProfile, uploadMyPhoto } from '../../features/employee/api/employee';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { validateFileUpload } from '../../utils/validation';

import { PersonalContactTab } from './components/PersonalContactTab';
import { EmploymentTab } from './components/EmploymentTab';
import { DocumentsTab } from './components/DocumentsTab';
import { BackgroundTab } from './components/BackgroundTab';
import { getErrMsg } from './components/profileHelpers';
import styles from './MyProfilePage.module.scss';

type ProfileTab = 'personal' | 'employment' | 'documents' | 'background';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'personal', label: 'Personal & Contact' },
  { id: 'employment', label: 'Employment & Compensation' },
  { id: 'documents', label: 'Documents' },
  { id: 'background', label: 'Education & Experience' },
];

const MyProfilePage: React.FC = () => {
  const queryClient = useQueryClient();
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['employee', 'me', 'profile'],
    queryFn: () => getMyProfile(),
  });

  const detail = response?.data;

  const fullName = useMemo(() => {
    if (!detail) return '';
    return [detail.firstName, detail.middleName, detail.lastName].filter(Boolean).join(' ');
  }, [detail]);

  const initials = useMemo(() => {
    if (!detail) return 'ME';
    return `${detail.firstName?.[0] ?? ''}${detail.lastName?.[0] ?? ''}`.toUpperCase() || 'ME';
  }, [detail]);

  const refreshProfile = async () => {
    await queryClient.invalidateQueries({ queryKey: ['employee', 'me', 'profile'] });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fileError = validateFileUpload(file, {
      maxSizeBytes: 5 * 1024 * 1024,
      allowedMimePrefixes: ['image/'],
      label: 'Profile photo',
    });
    if (fileError) {
      showToast(fileError, 'error');
      return;
    }
    try {
      setUploadingPhoto(true);
      await uploadMyPhoto(file);
      await refreshProfile();
      showToast('Profile photo updated', 'success');
    } catch (err) {
      showToast(getErrMsg(err, 'Failed to upload photo'), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <PageHeader title="My Profile" subtitle="View and manage your personal information" />
        <div className={styles.stateBox}>
          <Loader size="md" />
          <p>Loading your profile...</p>
        </div>
      </div>
    );
  }

  if (isError || !detail) {
    return (
      <div className={styles.page}>
        <PageHeader title="My Profile" subtitle="View and manage your personal information" />
        <div className={styles.stateBox}>
          <p>Unable to load your profile right now.</p>
          <Button variant="primary" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const avatarSrc = resolveAssetUrl(detail.avatar);
  const designationTitle = detail.designation?.title || detail.profile?.designation || 'Employee';
  const departmentName = detail.department?.name || detail.profile?.department || '—';

  return (
    <div className={styles.page}>
      <PageHeader
        title="My Profile"
        subtitle="View and update your profile, employment details, and documents"
      />

      <div className={styles.headerCard}>
        <div className={styles.avatarBlock}>
          <div className={styles.avatarWrap}>
            {avatarSrc ? <img src={avatarSrc} alt={fullName} /> : <span>{initials}</span>}
          </div>
          <div className={styles.nameBlock}>
            <h2>{fullName}</h2>
            <p>
              {designationTitle} &middot; {departmentName}
            </p>
            <div className={styles.metaRow}>
              <span className={`${styles.badge} ${styles.statusBadge}`}>
                {detail.status || 'ACTIVE'}
              </span>
              {detail.profile?.employeeId && (
                <span className={styles.badge}>ID: {detail.profile.employeeId}</span>
              )}
              {detail.profile?.workModel && (
                <span className={styles.badge}>{detail.profile.workModel}</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePhotoChange}
          />
          <Button
            variant="outline"
            disabled={uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
          >
            <Camera size={16} />
            <span>{uploadingPhoto ? 'Uploading...' : 'Update Photo'}</span>
          </Button>
        </div>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'personal' && (
        <PersonalContactTab detail={detail} refreshProfile={refreshProfile} styles={styles} />
      )}

      {activeTab === 'employment' && (
        <EmploymentTab
          detail={detail}
          departmentName={departmentName}
          designationTitle={designationTitle}
          styles={styles}
        />
      )}

      {activeTab === 'documents' && (
        <DocumentsTab detail={detail} refreshProfile={refreshProfile} styles={styles} />
      )}

      {activeTab === 'background' && (
        <BackgroundTab detail={detail} refreshProfile={refreshProfile} styles={styles} />
      )}
    </div>
  );
};

export default MyProfilePage;
