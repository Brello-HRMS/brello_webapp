import React from 'react';
import { FileText, Pencil, Trash2 } from 'lucide-react';

import { Button } from '../../../../components/common/Button/Button';

import styles from './SalaryTemplates.module.scss';

import type { SalaryTemplate } from '../../types/payrollConfigTypes';

interface SalaryTemplatesProps {
  templates: SalaryTemplate[];
  onCreateTemplate: () => void;
  onEditTemplate: (template: SalaryTemplate) => void;
  onDeleteTemplate: (template: SalaryTemplate) => void;
  /** Creates a ready-made template from the active components (shown when there are none). */
  onCreateStandardTemplate?: () => void;
  isCreatingStandard?: boolean;
  canCreateStandard?: boolean;
}

export const SalaryTemplates: React.FC<SalaryTemplatesProps> = ({
  templates,
  onCreateTemplate,
  onEditTemplate,
  onDeleteTemplate,
  onCreateStandardTemplate,
  isCreatingStandard = false,
  canCreateStandard = true,
}) => {
  if (templates.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <FileText size={32} className={styles.emptyIcon} aria-hidden />
          <p className={styles.emptyTitle}>No salary templates yet</p>
          <p className={styles.emptyDesc}>
            A template decides which components make up a salary. Start from the standard one and
            adjust it later, or build your own.
          </p>
          <div className={styles.emptyActions}>
            {onCreateStandardTemplate && (
              <Button
                onClick={onCreateStandardTemplate}
                isLoading={isCreatingStandard}
                disabled={!canCreateStandard}
                title={canCreateStandard ? undefined : 'Add salary components first'}
              >
                Create from standard template
              </Button>
            )}
            <Button variant="outline" onClick={onCreateTemplate}>
              Create custom template
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Button variant="primary" onClick={onCreateTemplate}>
          + Create template
        </Button>
      </div>

      <div className={styles.templateList}>
        {templates.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            onEdit={() => onEditTemplate(template)}
            onDelete={() => onDeleteTemplate(template)}
          />
        ))}
      </div>
    </div>
  );
};

interface TemplateCardProps {
  template: SalaryTemplate;
  onEdit: () => void;
  onDelete: () => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({ template, onEdit, onDelete }) => {
  const isActive = template.is_active;

  const earningCount =
    template.components?.filter((c) => c.component?.component_type === 'earning').length || 0;
  const deductionCount =
    template.components?.filter((c) => c.component?.component_type === 'deduction').length || 0;
  const totalComponents = template.components?.length || 0;

  return (
    <div className={styles.card}>
      <div className={styles.cardContent}>
        <div className={styles.cardInfo}>
          <h3 className={styles.cardTitle}>{template.name}</h3>
          <p className={styles.cardDescription}>{template.description}</p>

          <div className={styles.tagRow}>
            <span className={`${styles.tag} ${styles.tagBlue}`}>{totalComponents} components</span>
            <span className={`${styles.tag} ${styles.tagGreen}`}>{earningCount} earnings</span>
            <span className={`${styles.tag} ${styles.tagRed}`}>{deductionCount} deductions</span>
            <span className={`${styles.tag} ${styles.tagActive}`}>
              ● {isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>

        <div className={styles.cardActions}>
          <button className={styles.iconButton} aria-label="Edit template" onClick={onEdit}>
            <Pencil size={18} />
          </button>
          <button
            className={`${styles.iconButton} ${styles.iconButtonDanger}`}
            aria-label="Delete template"
            onClick={onDelete}
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
