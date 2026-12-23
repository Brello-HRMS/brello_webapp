import { useLocation, useSearchParams } from 'react-router-dom';
import { Bookmark, Columns3, Info, SlidersHorizontal, Zap } from 'lucide-react';

import { useWorkProjectContext } from '../layout/workOutletContext';
import { useWorkBoard } from '../../hooks/useWorkBoard';
import { WorkErrorState, WorkSkeleton } from '../shared/WorkStates';
import { cx } from '../../utils/cx';

import { GeneralSection } from './GeneralSection';
import { WorkflowSection } from './WorkflowSection';
import { CustomFieldsSection } from './CustomFieldsSection';
import { AutomationsSection } from './AutomationsSection';
import { SavedFiltersSection } from './SavedFiltersSection';
import styles from './Settings.module.scss';

type SectionId = 'general' | 'workflow' | 'fields' | 'automations' | 'filters';

const SECTIONS: Array<{ id: SectionId; label: string; icon: typeof Info }> = [
  { id: 'general', label: 'General', icon: Info },
  { id: 'workflow', label: 'Workflow', icon: Columns3 },
  { id: 'fields', label: 'Custom fields', icon: SlidersHorizontal },
  { id: 'automations', label: 'Automations', icon: Zap },
  { id: 'filters', label: 'Saved views', icon: Bookmark },
];

const isSectionId = (value: string | null): value is SectionId =>
  SECTIONS.some((s) => s.id === value);

export const SettingsView = () => {
  const { projectId } = useWorkProjectContext();
  const { board, isLoading, isError, refetch } = useWorkBoard(projectId);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const rawSection = searchParams.get('section');
  const section: SectionId = isSectionId(rawSection) ? rawSection : 'general';

  function handleSelect(id: SectionId) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('section', id);
        return next;
      },
      // Keep the "Back" target the header gear passed in
      { replace: true, state: location.state as unknown },
    );
  }

  if (isLoading) return <WorkSkeleton rows={8} />;
  if (isError || !board) return <WorkErrorState onRetry={() => void refetch()} />;

  return (
    <div className={styles.layout}>
      <nav className={styles.nav} aria-label="Project settings sections">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={cx(styles.navItem, section === id && styles.navItemActive)}
            aria-current={section === id ? 'page' : undefined}
            onClick={() => handleSelect(id)}
          >
            <Icon size={15} aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      <div className={styles.content}>
        {section === 'general' && <GeneralSection projectId={projectId} />}
        {section === 'workflow' && <WorkflowSection projectId={projectId} />}
        {section === 'fields' && <CustomFieldsSection projectId={projectId} />}
        {section === 'automations' && <AutomationsSection projectId={projectId} />}
        {section === 'filters' && <SavedFiltersSection projectId={projectId} />}
      </div>
    </div>
  );
};

export default SettingsView;
