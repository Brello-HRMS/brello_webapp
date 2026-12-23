import React, { useRef, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { PageHeader } from '../../components/common';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import TemplatesTab from './TemplatesPage';
import CategoriesTab from './CategoriesPage';
import SignatoriesTab from './SignatoriesPage';
import LetterSettingsTab from './LetterSettingsPage';
import styles from './LetterSetupPage.module.scss';

enum TabType {
  TEMPLATES = 'templates',
  CATEGORIES = 'categories',
  SIGNATORIES = 'signatories',
  SETTINGS = 'settings',
}

const LetterSetupPage: React.FC = () => {
  const isMounted = useRef(false);

  // The tab lives in the URL (?tab=…) so links and the template editor's back
  // button land on the right tab. The route itself stays /letter-management/setup,
  // which keeps the sidebar highlight working.
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as TabType | null;
  const activeTab: TabType = Object.values(TabType).includes(tabParam as TabType)
    ? (tabParam as TabType)
    : TabType.TEMPLATES;
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);

  const { hasViewAccess: hasTemplatesAccess } = useModuleAccess(ModuleCode.LETTER_TEMPLATES);

  const tabs = useMemo(() => {
    const availableTabs = [];
    if (hasTemplatesAccess) {
      availableTabs.push(
        { id: TabType.TEMPLATES, label: 'Templates' },
        { id: TabType.CATEGORIES, label: 'Categories' },
        { id: TabType.SIGNATORIES, label: 'Signatories' },
        { id: TabType.SETTINGS, label: 'Settings' },
      );
    }
    return availableTabs;
  }, [hasTemplatesAccess]);

  React.useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    // Reset actions on tab switch
    setHeaderActions(null);
  }, [activeTab]);

  const handleTabChange = (tabId: TabType) => {
    setSearchParams(tabId === TabType.TEMPLATES ? {} : { tab: tabId }, { replace: true });
  };

  const getTitleAndSubtitle = () => {
    switch (activeTab) {
      case TabType.TEMPLATES:
        return {
          title: 'Letter templates',
          subtitle: 'Reusable templates for the letters you issue to employees and candidates.',
        };
      case TabType.CATEGORIES:
        return {
          title: 'Letter categories',
          subtitle: 'Group templates by the kind of letter they produce.',
        };
      case TabType.SIGNATORIES:
        return {
          title: 'Letter signatories',
          subtitle:
            'People who sign issued letters. The default signs any template without its own.',
        };
      case TabType.SETTINGS:
        return {
          title: 'Letter settings',
          subtitle: 'Numbering, date format, and the default signatory for issued letters.',
        };
      default:
        return { title: 'Letters', subtitle: '' };
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case TabType.TEMPLATES:
        return <TemplatesTab setHeaderActions={setHeaderActions} />;
      case TabType.CATEGORIES:
        return <CategoriesTab setHeaderActions={setHeaderActions} />;
      case TabType.SIGNATORIES:
        return <SignatoriesTab setHeaderActions={setHeaderActions} />;
      case TabType.SETTINGS:
        return <LetterSettingsTab setHeaderActions={setHeaderActions} />;
      default:
        return null;
    }
  };

  const { title, subtitle } = getTitleAndSubtitle();

  return (
    <div className={styles.container}>
      <PageHeader title={title} subtitle={subtitle} actions={headerActions} />

      {tabs.length > 0 && (
        <div className={styles.tabsContainer}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`${styles.tabButton} ${activeTab === tab.id ? styles.active : ''}`}
              onClick={() => handleTabChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.tabContent}>{renderTabContent()}</div>
    </div>
  );
};

export default LetterSetupPage;
