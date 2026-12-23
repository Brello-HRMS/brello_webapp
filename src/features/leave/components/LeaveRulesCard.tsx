import React from 'react';
import { useFormContext, Controller } from 'react-hook-form';

import { Input } from '../../../components/ui/Input/Input';
import { ToggleButton } from '../../../components/common/ToggleButton/ToggleButton';
import { sumLeaveDays, type LeaveConfigFormValues } from '../schemas/leaveConfig.schema';

import styles from './LeaveRulesCard.module.scss';

export const LeaveRulesCard: React.FC = () => {
  const { control, watch } = useFormContext<LeaveConfigFormValues>();

  const allocatedDays = sumLeaveDays(watch('leaveTypes'));

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h3>Total leave and rules</h3>
      </div>
      <div className={styles.content}>
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Total leave per year</div>
          <p className={styles.description}>
            Worked out from the leave types below — change a type&apos;s days to change this.
          </p>
          <div className={styles.badge}>
            {allocatedDays} {allocatedDays === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionTitle}>Rules</div>

          <div className={styles.rulesList}>
            <div className={styles.ruleItem}>
              <div className={styles.ruleInfo}>
                <h4>Approval required</h4>
                <p>Leave requests need manager approval</p>
              </div>
              <Controller
                name="rules.approvalRequired"
                control={control}
                render={({ field }) => (
                  <ToggleButton checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>

            <div className={styles.ruleItem}>
              <div className={styles.ruleInfo}>
                <h4>Max leave per month</h4>
                <p>Limit how many days can be taken in one month</p>
              </div>
              <div className={styles.inputGroup}>
                <div className={styles.inputWrapper}>
                  <Controller
                    name="rules.maxPerMonth"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Input
                        type="number"
                        value={field.value ?? ''}
                        onChange={(e) =>
                          field.onChange(e.target.value ? Number(e.target.value) : undefined)
                        }
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                </div>
                <span className={styles.inputSuffix}>Days</span>
              </div>
            </div>

            <div className={styles.ruleItem}>
              <div className={styles.ruleInfo}>
                <h4>Backdated leave</h4>
                <p>Allow leave application for past dates</p>
              </div>
              <Controller
                name="rules.allowBackdated"
                control={control}
                render={({ field }) => (
                  <ToggleButton checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>

            {watch('rules.allowBackdated') && (
              <div className={styles.ruleItem}>
                <div className={styles.ruleInfo}>
                  <h4>Max backdated days</h4>
                  <p>Limit how many days in the past leave can be applied</p>
                </div>
                <div className={styles.inputGroup}>
                  <div className={styles.inputWrapper}>
                    <Controller
                      name="rules.maxBackdatedDays"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Input
                          type="number"
                          value={field.value ?? ''}
                          onChange={(e) =>
                            field.onChange(e.target.value ? Number(e.target.value) : undefined)
                          }
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  </div>
                  <span className={styles.inputSuffix}>Days</span>
                </div>
              </div>
            )}

            <div className={styles.ruleItem}>
              <div className={styles.ruleInfo}>
                <h4>Sandwich rule</h4>
                <p>Count weekends and holidays between leave days as leave</p>
              </div>
              <Controller
                name="rules.sandwichRule"
                control={control}
                render={({ field }) => (
                  <ToggleButton checked={field.value} onChange={field.onChange} />
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
