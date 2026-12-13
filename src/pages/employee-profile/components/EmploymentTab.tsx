import React from 'react';

import { formatDateInput, type ProfileDetail } from './profileHelpers';

interface EmploymentTabProps {
  detail: ProfileDetail;
  departmentName: string;
  designationTitle: string;
  styles: Record<string, string>;
}

/**
 * Displays read-only employment, bank/statutory details, and assigned assets.
 */
export const EmploymentTab: React.FC<EmploymentTabProps> = ({
  detail,
  departmentName,
  designationTitle,
  styles,
}) => (
  <div className={styles.sectionStack}>
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3>Employment Details</h3>
      </div>
      <div className={styles.grid}>
        <div className={styles.field}>
          <label>Employee ID</label>
          <span className={styles.fieldValue}>{detail.profile?.employeeId || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>Department</label>
          <span className={styles.fieldValue}>{departmentName}</span>
        </div>
        <div className={styles.field}>
          <label>Designation</label>
          <span className={styles.fieldValue}>{designationTitle}</span>
        </div>
        <div className={styles.field}>
          <label>Employment Type</label>
          <span className={styles.fieldValue}>{detail.profile?.employmentType || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>Work Model</label>
          <span className={styles.fieldValue}>{detail.profile?.workModel || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>Joining Date</label>
          <span className={styles.fieldValue}>
            {formatDateInput(detail.profile?.joiningDate) || '—'}
          </span>
        </div>
        <div className={styles.field}>
          <label>Notice Period</label>
          <span className={styles.fieldValue}>
            {detail.profile?.noticePeriod != null ? `${detail.profile.noticePeriod} days` : '—'}
          </span>
        </div>
        <div className={styles.field}>
          <label>Tax Regime</label>
          <span className={styles.fieldValue}>{detail.profile?.taxRegime || '—'}</span>
        </div>
      </div>
    </div>

    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3>Bank &amp; Statutory Details</h3>
      </div>
      <div className={styles.grid}>
        <div className={styles.field}>
          <label>Bank Name</label>
          <span className={styles.fieldValue}>{detail.bankInfo?.bank_name || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>Account Number</label>
          <span className={styles.fieldValue}>{detail.bankInfo?.account_number || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>IFSC Code</label>
          <span className={styles.fieldValue}>{detail.bankInfo?.ifsc_code || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>PAN</label>
          <span className={styles.fieldValue}>{detail.govInfo?.pan || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>UAN</label>
          <span className={styles.fieldValue}>{detail.govInfo?.uan || '—'}</span>
        </div>
        <div className={styles.field}>
          <label>Aadhaar</label>
          <span className={styles.fieldValue}>{detail.govInfo?.aadhaar || '—'}</span>
        </div>
      </div>
    </div>

    {detail.assets?.length > 0 && (
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h3>Assigned Assets</h3>
        </div>
        <div className={styles.list}>
          {detail.assets.map((asset) => (
            <div key={asset.id} className={styles.listItem}>
              <div className={styles.listMain}>
                <strong>{asset.name}</strong>
                <span>Status: {asset.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);
