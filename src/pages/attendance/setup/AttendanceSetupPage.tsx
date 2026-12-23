import React, { useCallback, useState } from 'react';
import { Plus, Settings2 } from 'lucide-react';

import { Button, PageHeader } from '../../../components/common';
import ShiftsTab from '../../../features/attendance/setup/components/ShiftsTab';
import WeeklyOffsTab from '../../../features/attendance/setup/components/WeeklyOffsTab';
import RulesTab from '../../../features/attendance/setup/components/RulesTab';
import AssignTab from '../../../features/attendance/setup/components/AssignTab';
import { PoliciesView } from '../../../features/attendance/setup/components/PoliciesView';
import { AttendancePolicyDrawer } from '../../../features/attendance/setup/components/AttendancePolicyDrawer';
import {
  tabs,
  getTitleAndSubtitle,
  TabType,
} from '../../../features/attendance/setup/constants/setupConstants';

import styles from './AttendanceSetupPage.module.scss';

import type { IRule } from '../../../features/attendance/setup/types/setupTypes';

/**
 * Attendance policies: one list, one drawer. The separate shift / weekly-off /
 * rule / assign screens stay available under "Advanced".
 */
const AttendanceSetupPage: React.FC = () => {
  const [isAdvanced, setIsAdvanced] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>(TabType.SHIFTS);
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<IRule | null>(null);

  const openCreate = useCallback(() => {
    setEditingRule(null);
    setIsDrawerOpen(true);
  }, []);
  const openEdit = useCallback((rule: IRule) => {
    setEditingRule(rule);
    setIsDrawerOpen(true);
  }, []);

  const selectTab = (tab: TabType) => {
    setHeaderActions(null);
    setActiveTab(tab);
  };

  const toggleAdvanced = () => {
    setHeaderActions(null);
    setIsAdvanced((v) => !v);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case TabType.SHIFTS:
        return <ShiftsTab setHeaderActions={setHeaderActions} />;
      case TabType.WEEKLY_OFFS:
        return <WeeklyOffsTab setHeaderActions={setHeaderActions} />;
      case TabType.RULES:
        return <RulesTab setHeaderActions={setHeaderActions} />;
      case TabType.ASSIGN:
        return <AssignTab setHeaderActions={setHeaderActions} />;
      default:
        return null;
    }
  };

  const advancedHeading = getTitleAndSubtitle(activeTab);

  return (
    <div className={styles.container}>
      <PageHeader
        title="Attendance policies"
        subtitle="Working hours, days off and check-in rules, and who they apply to."
        actions={
          <div className={styles.headerActions}>
            <Button variant="secondary" onClick={toggleAdvanced} aria-pressed={isAdvanced}>
              <Settings2 size={16} />
              {isAdvanced ? 'Back to policies' : 'Advanced'}
            </Button>
            {isAdvanced ? (
              headerActions
            ) : (
              <Button variant="primary" onClick={openCreate}>
                <Plus size={16} />
                New policy
              </Button>
            )}
          </div>
        }
      />

      {isAdvanced ? (
        <>
          <p className={styles.advancedIntro}>
            Edit shifts, weekly offs, rules and assignments separately. Most changes are easier from
            the policy itself.
          </p>
          <div className={styles.tabsContainer} role="tablist" aria-label="Advanced settings">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`${styles.tabButton} ${activeTab === tab.id ? styles.active : ''}`}
                onClick={() => selectTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <p className={styles.tabSubtitle}>{advancedHeading.subtitle}</p>
          <div className={styles.tabContent}>{renderTabContent()}</div>
        </>
      ) : (
        <PoliciesView onCreate={openCreate} onEdit={openEdit} />
      )}

      <AttendancePolicyDrawer
        key={editingRule?.id ?? 'new'}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        rule={editingRule}
      />
    </div>
  );
};

export default AttendanceSetupPage;
