import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info, Pencil } from 'lucide-react';

import { Select } from '../../../../../components/common';
import { Input } from '../../../../../components/ui/Input/Input';
import { useEmployeeMutations } from '../../../hooks/useEmployeeMutations';
import { FormActions } from '../../ProfileSections/SectionCard';
import {
  payrollSchema,
  type PayrollInput,
  type PayrollValues,
} from '../../../validation/employeeSchemas';
import sectionStyles from '../../ProfileSections/ProfileSections.module.scss';

import styles from './PayrollSummaryCard.module.scss';

import type { EmployeeDetail } from '../../../types/employeeType';

interface PayrollSummaryCardProps {
  employee: EmployeeDetail;
  /** Lets admins fill in bank and tax details here (salary comes from Payroll) */
  canEdit?: boolean;
}

const TAX_REGIME_OPTIONS = [
  { label: 'New regime', value: 'NEW' },
  { label: 'Old regime', value: 'OLD' },
];

const PayrollForm: React.FC<{ employee: EmployeeDetail; onDone: () => void }> = ({
  employee,
  onDone,
}) => {
  const { updatePayroll } = useEmployeeMutations(employee.id);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PayrollInput, unknown, PayrollValues>({
    resolver: zodResolver(payrollSchema),
    defaultValues: {
      taxRegime: employee.profile?.taxRegime || 'NEW',
      pan: employee.govInfo?.pan ?? '',
      uan: employee.govInfo?.uan ?? '',
      accountNumber: employee.bankInfo?.account_number ?? '',
      bankName: employee.bankInfo?.bank_name ?? '',
      ifscCode: employee.bankInfo?.ifsc_code ?? '',
    },
  });

  const onSubmit = (v: PayrollValues) =>
    updatePayroll.mutate(
      {
        taxRegime: v.taxRegime,
        gov_info: { pan: v.pan, uan: v.uan || undefined },
        bank_info: { accountNumber: v.accountNumber, bankName: v.bankName, ifscCode: v.ifscCode },
      },
      { onSuccess: onDone },
    );

  return (
    <form className={sectionStyles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
      <Input
        label="Account number"
        required
        inputMode="numeric"
        {...register('accountNumber')}
        error={errors.accountNumber?.message}
      />
      <div className={sectionStyles.formRow}>
        <Input
          label="Bank name"
          required
          {...register('bankName')}
          error={errors.bankName?.message}
        />
        <Input
          label="IFSC code"
          required
          placeholder="ABCD0123456"
          {...register('ifscCode')}
          error={errors.ifscCode?.message}
        />
      </div>
      <div className={sectionStyles.formRow}>
        <Input
          label="PAN"
          required
          placeholder="ABCDE1234F"
          {...register('pan')}
          error={errors.pan?.message}
        />
        <Controller
          name="taxRegime"
          control={control}
          render={({ field }) => (
            <Select
              label="Tax regime"
              required
              options={TAX_REGIME_OPTIONS}
              value={field.value}
              onChange={(v) => field.onChange(String(v))}
              error={errors.taxRegime?.message}
            />
          )}
        />
      </div>
      <Input
        label="UAN (optional)"
        placeholder="12 digits"
        inputMode="numeric"
        {...register('uan')}
        error={errors.uan?.message}
      />
      <FormActions onCancel={onDone} isSaving={updatePayroll.isPending} />
    </form>
  );
};

const formatCurrency = (val: string | null | undefined): string => {
  if (!val) return '—';
  const num = parseFloat(val);
  if (isNaN(num)) return val;
  return `₹${num.toLocaleString('en-IN')}`;
};

const maskAccountNumber = (acc: string | null | undefined): string => {
  if (!acc) return '—';
  if (acc.length <= 4) return acc;
  return `${'•'.repeat(acc.length - 4)}${acc.slice(-4)}`;
};

export const PayrollSummaryCard: React.FC<PayrollSummaryCardProps> = ({
  employee,
  canEdit = false,
}) => {
  const { profile, bankInfo, govInfo } = employee;
  const [isEditing, setIsEditing] = useState(false);

  const totalCtc = profile?.totalCtc || profile?.annualCtc;

  return (
    <div className={styles.wrapper}>
      <div className={styles.titleRow}>
        <h3 className={styles.sectionTitle}>Payroll</h3>
        {canEdit && !isEditing && (
          <button
            type="button"
            className={sectionStyles.headerAction}
            onClick={() => setIsEditing(true)}
          >
            <Pencil size={13} aria-hidden /> Edit bank & tax
          </button>
        )}
      </div>

      {/* Salary Structure */}
      <div className={styles.subSectionLabel}>Salary structure</div>
      <div className={styles.infoRows}>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Annual CTC</span>
          <span className={styles.infoValue}>{formatCurrency(profile?.annualCtc)}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Monthly gross</span>
          <span className={styles.infoValue}>{formatCurrency(profile?.monthlyGross)}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>Allowances</span>
          <span className={styles.infoValue}>{formatCurrency(profile?.allowances)}</span>
        </div>
      </div>

      {/* Total CTC highlight box */}
      <div className={styles.totalCtcBox}>
        <div className={styles.totalCtcContent}>
          <span className={styles.totalCtcLabel}>Total CTC</span>
          <span className={styles.totalCtcValue}>{formatCurrency(totalCtc)}</span>
        </div>
        <Info size={15} className={styles.totalCtcIcon} />
      </div>

      <div className={styles.divider} />

      {isEditing ? (
        <PayrollForm employee={employee} onDone={() => setIsEditing(false)} />
      ) : (
        <>
          {/* Bank Details */}
          <div className={styles.subSectionLabel}>Bank details</div>
          <div className={styles.infoRows}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>A/c no.</span>
              <span className={styles.infoValue}>
                {maskAccountNumber(bankInfo?.account_number)}
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Bank name</span>
              <span className={styles.infoValue}>{bankInfo?.bank_name || '—'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>IFSC</span>
              <span className={styles.infoValue}>{bankInfo?.ifsc_code || '—'}</span>
            </div>
          </div>

          <div className={styles.divider} />

          {/* Tax & Gov Info */}
          <div className={styles.subSectionLabel}>Tax & PF</div>
          <div className={styles.infoRows}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>PAN</span>
              <span className={styles.infoValue}>{govInfo?.pan || '—'}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Tax regime</span>
              <span className={styles.infoValue}>
                {profile?.taxRegime === 'NEW'
                  ? 'New regime'
                  : profile?.taxRegime === 'OLD'
                    ? 'Old regime'
                    : '—'}
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>UAN</span>
              <span className={styles.infoValue}>{govInfo?.uan || '—'}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
