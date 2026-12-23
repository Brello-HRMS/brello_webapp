import React, { useRef, useState } from 'react';
import { Camera, LogOut, Mail, Pencil, Send } from 'lucide-react';

import { Button } from '../../../../../components/common';
import { resolveAssetUrl } from '../../../../../utils/assetUrl';
import { validateFileUpload } from '../../../../../utils/validation';
import { showToast } from '../../../../ToastFeature/ShowToast';
import {
  RowActionsMenu,
  type RowAction,
} from '../../../../department/components/MasterList/RowActionsMenu';
import { useEmployeeMutations } from '../../../hooks/useEmployeeMutations';
import { getInitials } from '../../../utils/employeeDisplay';

import styles from './EmployeeDetailHeader.module.scss';

import type { EmployeeDetail } from '../../../types/employeeType';

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Not invited',
  INVITED: 'Invited',
  ACTIVE: 'Active',
  OFFBOARDING: 'Offboarding',
  INACTIVE: 'Inactive',
};

const getEmployeeCode = (employee: EmployeeDetail) =>
  employee.profile?.employeeId
    ? `EMP-${employee.profile.employeeId}`
    : `EMP-${employee.id.substring(0, 3).toUpperCase()}`;

const getStatus = (employee: EmployeeDetail) => {
  const raw = (employee.profile?.employeeStatus || employee.status || 'ACTIVE').toUpperCase();
  return { raw, label: STATUS_LABELS[raw] ?? raw.charAt(0) + raw.slice(1).toLowerCase() };
};

interface EmployeeDetailHeaderProps {
  employee: EmployeeDetail;
  /** Lets the viewer change the photo */
  canEdit?: boolean;
  /** Upload through a different endpoint (e.g. "my profile"); defaults to the admin endpoint */
  onUploadPhoto?: (file: File) => Promise<unknown>;
}

/** Photo, name, designation and status. Job facts live in the Job details card. */
export const EmployeeDetailHeader: React.FC<EmployeeDetailHeaderProps> = ({
  employee,
  canEdit = false,
  onUploadPhoto,
}) => {
  const { firstName, lastName, profile, avatar } = employee;
  const fileRef = useRef<HTMLInputElement>(null);
  const { uploadPhoto } = useEmployeeMutations(employee.id);
  const [isUploadingCustom, setIsUploadingCustom] = useState(false);
  const isUploading = onUploadPhoto ? isUploadingCustom : uploadPhoto.isPending;

  const fullName = `${firstName} ${lastName}`.trim();
  const designation = employee.designation?.title || profile?.designation || 'No designation';
  const department = employee.department?.name || profile?.department;
  const avatarUrl = resolveAssetUrl(avatar);
  const status = getStatus(employee);

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    if (onUploadPhoto) {
      setIsUploadingCustom(true);
      onUploadPhoto(file)
        .catch(() => undefined) // the caller reports errors
        .finally(() => setIsUploadingCustom(false));
      return;
    }
    uploadPhoto.mutate(file);
  };

  const avatarContent = avatarUrl ? (
    <img src={avatarUrl} alt={fullName} className={styles.avatarImage} />
  ) : (
    <span className={styles.avatarInitials}>{getInitials(firstName, lastName)}</span>
  );

  return (
    <div className={styles.card}>
      <div className={styles.topSection}>
        <div className={styles.avatarWrapper}>
          {canEdit ? (
            <>
              <button
                type="button"
                className={`${styles.avatarBox} ${styles.avatarButton}`}
                onClick={() => fileRef.current?.click()}
                disabled={isUploading}
                aria-label="Change photo"
              >
                {avatarContent}
                <span className={styles.avatarOverlay}>
                  <Camera size={18} aria-hidden />
                  {isUploading ? 'Uploading…' : 'Change photo'}
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handlePhoto}
                data-testid="employee-photo-input"
              />
            </>
          ) : (
            <div className={styles.avatarBox}>{avatarContent}</div>
          )}
        </div>

        <div className={styles.info}>
          <h2 className={styles.name}>{fullName}</h2>
          <p className={styles.designation}>
            {designation}
            {department ? ` · ${department}` : ''}
          </p>
          <div className={styles.chips}>
            <span
              className={`${styles.statusBadge} ${
                status.raw === 'ACTIVE' ? '' : styles.statusBadgeMuted
              }`}
            >
              <span className={styles.statusDot} />
              {status.label}
            </span>
            <span className={styles.empIdChip}>ID: {getEmployeeCode(employee)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface EmployeeDetailPageHeaderProps {
  employee: EmployeeDetail;
  /** Primary action: opens the job details editor */
  onEdit?: () => void;
  /** Present when the employee can be offboarded */
  onOffboardClick?: () => void;
  /** Send (or resend) the sign-in invite */
  onSendInvite?: () => void;
  isSendingInvite?: boolean;
}

/**
 * Page title row. One primary action: "Send invite" for people who were added
 * but never invited, otherwise "Edit". Rarer and riskier actions live in "⋯".
 */
export const EmployeeDetailPageHeader: React.FC<EmployeeDetailPageHeaderProps> = ({
  employee,
  onEdit,
  onOffboardClick,
  onSendInvite,
  isSendingInvite,
}) => {
  const status = getStatus(employee).raw;
  const needsInvite = status === 'DRAFT' && !!onSendInvite;

  const menuActions: RowAction[] = [];
  if (needsInvite && onEdit) {
    menuActions.push({ label: 'Edit job details', icon: <Pencil size={14} />, onClick: onEdit });
  }
  if (status === 'INVITED' && onSendInvite) {
    menuActions.push({
      label: 'Resend invite',
      icon: <Mail size={14} />,
      onClick: onSendInvite,
    });
  }
  if (onOffboardClick) {
    menuActions.push({
      label: 'Offboard employee',
      icon: <LogOut size={14} />,
      onClick: onOffboardClick,
      danger: true,
    });
  }

  return (
    <div className={styles.pageHeaderRow}>
      <div>
        <h1 className={styles.pageTitle}>
          {employee.firstName} {employee.lastName}
        </h1>
        <p className={styles.pageSubtitle}>{getEmployeeCode(employee)}</p>
      </div>
      <div className={styles.headerActions}>
        {needsInvite ? (
          <Button variant="primary" onClick={onSendInvite} isLoading={isSendingInvite}>
            <Send size={16} aria-hidden />
            Send invite
          </Button>
        ) : (
          onEdit && (
            <Button variant="primary" onClick={onEdit}>
              <Pencil size={16} aria-hidden />
              Edit
            </Button>
          )
        )}
        <RowActionsMenu actions={menuActions} label="More actions" />
      </div>
    </div>
  );
};
