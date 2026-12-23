import React, { useState } from 'react';
import { Settings2, Shield, LayoutList, FileText, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { useQueryClient } from '@tanstack/react-query';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { Accordion } from '../../components/common/Accordion/Accordion';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { AlertModal } from '../../components/common/AlertModal/AlertModal';
import { PayrollCycleSetup } from '../../features/payroll/components/PayrollCycleSetup/PayrollCycleSetup';
import { StatutorySetupPF } from '../../features/payroll/components/StatutorySetupPF/StatutorySetupPF';
import {
  DEFAULT_PAYROLL_CYCLE,
  DEFAULT_PF_CONFIG,
} from '../../features/payroll/data/payrollDefaults';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { SalaryComponents } from '../../features/payroll/components/SalaryComponents/SalaryComponents';
import { SalaryTemplates } from '../../features/payroll/components/SalaryTemplates/SalaryTemplates';
import { AddComponentModal } from '../../features/payroll/components/AddComponentModal/AddComponentModal';
import { CreateSalaryTemplateModal } from '../../features/payroll/components/CreateSalaryTemplateModal/CreateSalaryTemplateModal';
import {
  usePayrollSettings,
  usePfConfig,
  useSalaryComponents,
  useSalaryTemplates,
} from '../../features/payroll/hooks/usePayrollConfig';
import {
  payrollCycleSchema,
  statutoryPfSchema,
} from '../../features/payroll/validation/payrollSchema';

import styles from './PayrollConfigPage.module.scss';

import type {
  PayrollCycleConfig,
  StatutoryPFConfig,
  AddComponentFormData,
  CreateTemplateFormData,
  SalaryComponent,
  SalaryTemplate,
} from '../../features/payroll/types/payrollConfigTypes';

const PayrollConfigPage: React.FC = () => {
  const queryClient = useQueryClient();
  const {
    settings,
    isLoading: isSettingsLoading,
    updateSettings,
    isUpdating: isSettingsUpdating,
  } = usePayrollSettings();

  const {
    pfConfig,
    isLoading: isPfLoading,
    updatePfConfig,
    isUpdating: isPfUpdating,
  } = usePfConfig();

  const {
    components,
    isLoading: isComponentsLoading,
    error: componentsError,
    createComponent,
    isCreating: isCreatingComponent,
    updateComponent,
    isUpdating: isUpdatingComponent,
    deleteComponent,
    isDeleting: isDeletingComponent,
  } = useSalaryComponents();

  const {
    templates,
    isLoading: isTemplatesLoading,
    error: templatesError,
    createTemplate,
    isCreating: isCreatingTemplate,
    updateTemplate,
    isUpdating: isUpdatingTemplate,
    deleteTemplate,
    isDeleting: isDeletingTemplate,
  } = useSalaryTemplates();

  // Unsaved edits to the two settings sections; null means "no changes".
  const [cycleEdits, setCycleEdits] = useState<PayrollCycleConfig | null>(null);
  const [pfEdits, setPfEdits] = useState<StatutoryPFConfig | null>(null);

  const [isAddComponentOpen, setIsAddComponentOpen] = useState(false);
  const [editingComponent, setEditingComponent] = useState<SalaryComponent | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [componentToDelete, setComponentToDelete] = useState<SalaryComponent | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [dependentNames, setDependentNames] = useState<string[]>([]);
  const [isCreateTemplateOpen, setIsCreateTemplateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SalaryTemplate | null>(null);
  const [isDeleteTemplateModalOpen, setIsDeleteTemplateModalOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<SalaryTemplate | null>(null);

  const cycleConfig = cycleEdits ?? settings ?? DEFAULT_PAYROLL_CYCLE;
  const pfDraft = pfEdits ?? pfConfig ?? DEFAULT_PF_CONFIG;
  // Settings that were never saved count as unsaved, so the defaults get stored.
  const isCycleDirty = !!cycleEdits || !settings;
  const isPfDirty = !!pfEdits || !pfConfig;
  const hasUnsavedChanges = isCycleDirty || isPfDirty;
  const isSaving = isSettingsUpdating || isPfUpdating;

  const discardChanges = () => {
    setCycleEdits(null);
    setPfEdits(null);
  };

  const handleSaveAll = async () => {
    const cycleParsed = payrollCycleSchema.safeParse(cycleConfig);
    if (isCycleDirty && !cycleParsed.success) {
      toast.error(cycleParsed.error.issues[0]?.message || 'Check the pay schedule settings');
      return;
    }
    const pfParsed = statutoryPfSchema.safeParse(pfDraft);
    if (isPfDirty && !pfParsed.success) {
      toast.error(pfParsed.error.issues[0]?.message || 'Check the provident fund settings');
      return;
    }

    try {
      if (isCycleDirty) {
        await updateSettings({
          financial_start_month: cycleConfig.financial_start_month,
          payout_type: cycleConfig.payout_type,
          payout_date: cycleConfig.payout_date,
          payout_day_shift: cycleConfig.payout_day_shift,
          consider_holidays: cycleConfig.consider_holidays,
          attendance_cutoff_type: cycleConfig.attendance_cutoff_type,
          attendance_cutoff_value: cycleConfig.attendance_cutoff_value,
        });
        setCycleEdits(null);
      }
      if (isPfDirty) {
        await updatePfConfig({
          employee_contribution: pfDraft.employee_contribution,
          employer_contribution: pfDraft.employer_contribution,
          minimum_salary_threshold: pfDraft.minimum_salary_threshold,
          is_enabled: pfDraft.is_enabled,
          effective_from: pfDraft.effective_from,
        });
        setPfEdits(null);
      }
      toast.success('Payroll settings saved');
    } catch {
      // Mutation hooks display error toast
    }
  };

  const handleCreateStandardTemplate = async () => {
    const active = [...components]
      .filter((c) => c.is_active)
      .sort((a, b) => a.calculation_priority - b.calculation_priority);
    if (active.length === 0) {
      toast.error('Add salary components first');
      return;
    }
    try {
      await createTemplate({
        name: 'Standard',
        description: 'All active salary components',
        is_active: true,
        components: active.map((c, index) => ({ component_id: c.id, sort_order: index + 1 })),
      });
    } catch {
      // Mutation hook displays error toast
    }
  };

  const handleDeleteComponent = (component: SalaryComponent) => {
    // UUID-based dependency check
    const dependents = components.filter((c) => c.calculate_from === component.id);

    if (dependents.length > 0) {
      setDependentNames(dependents.map((d) => d.name));
      setIsAlertModalOpen(true);
    } else {
      setComponentToDelete(component);
      setIsDeleteModalOpen(true);
    }
  };

  const confirmDeleteComponent = async () => {
    if (componentToDelete) {
      try {
        await deleteComponent(componentToDelete.id);
        setIsDeleteModalOpen(false);
        setComponentToDelete(null);
      } catch {
        toast.error('Failed to delete component');
      }
    }
  };

  const handleAddComponent = async (data: AddComponentFormData) => {
    if (editingComponent) {
      // UpdatePayrollComponentDto only allows: value, calculation_priority, is_active, is_taxable
      await updateComponent({
        id: editingComponent.id,
        data: {
          value: Number(data.value),
          is_taxable: data.taxable,
          is_active: data.status,
        },
      });
      setEditingComponent(null);
    } else {
      await createComponent({
        name: data.name,
        component_type: data.componentType,
        category: data.category,
        calculation_type: data.calculationType,
        calculate_from: data.calculateFrom || undefined,
        value: Number(data.value),
        is_taxable: data.taxable,
      });
    }
  };

  const handleEditComponent = (component: SalaryComponent) => {
    setEditingComponent(component);
    setIsAddComponentOpen(true);
  };

  const handleCreateTemplate = async (data: CreateTemplateFormData) => {
    const payload = {
      name: data.name,
      description: data.description,
      is_active: data.status,
      components: data.componentIds.map((id, index) => ({
        component_id: id,
        sort_order: index + 1,
      })),
    };

    if (editingTemplate) {
      await updateTemplate({ id: editingTemplate.id, data: payload });
      setEditingTemplate(null);
    } else {
      await createTemplate(payload);
    }
  };

  const handleEditTemplate = (template: SalaryTemplate) => {
    setEditingTemplate(template);
    setIsCreateTemplateOpen(true);
  };

  const handleDeleteTemplate = (template: SalaryTemplate) => {
    setTemplateToDelete(template);
    setIsDeleteTemplateModalOpen(true);
  };

  const confirmDeleteTemplate = async () => {
    if (templateToDelete) {
      try {
        await deleteTemplate(templateToDelete.id);
        setIsDeleteTemplateModalOpen(false);
        setTemplateToDelete(null);
      } catch {
        toast.error('Failed to delete template');
      }
    }
  };

  const isLoading = isSettingsLoading || isPfLoading || isComponentsLoading || isTemplatesLoading;

  if (isLoading) {
    return (
      <div className={styles.loader}>
        <Loader2 className={styles.spin} size={32} />
      </div>
    );
  }

  if (componentsError || templatesError) {
    return (
      <ErrorState
        title="Couldn't load payroll settings"
        onRetry={() => void queryClient.invalidateQueries({ queryKey: ['payroll'] })}
      />
    );
  }

  // Open only the first section that still needs setting up.
  const sectionComplete = [!!settings, !!pfConfig, components.length > 0, templates.length > 0];
  const firstIncomplete = sectionComplete.indexOf(false);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Payroll settings"
        subtitle="When employees are paid, statutory deductions, and what makes up a salary."
      />

      <Accordion
        title="Pay schedule"
        icon={<Settings2 size={18} />}
        defaultExpanded={firstIncomplete === 0}
      >
        <PayrollCycleSetup config={cycleConfig} onChange={setCycleEdits} />
      </Accordion>

      <Accordion
        title="Provident fund (PF)"
        icon={<Shield size={18} />}
        badge={pfDraft.is_enabled ? 'On' : 'Off'}
        defaultExpanded={firstIncomplete === 1}
      >
        <StatutorySetupPF config={pfDraft} onChange={setPfEdits} />
      </Accordion>

      <Accordion
        title="Salary components"
        icon={<LayoutList size={18} />}
        badge={`${components.length} components`}
        defaultExpanded={firstIncomplete === 2}
      >
        <SalaryComponents
          components={components}
          onAddComponent={() => {
            setEditingComponent(null);
            setIsAddComponentOpen(true);
          }}
          onEditComponent={handleEditComponent}
          onDeleteComponent={handleDeleteComponent}
        />
      </Accordion>

      <Accordion
        title="Salary templates"
        icon={<FileText size={18} />}
        badge={`${templates.length} templates`}
        defaultExpanded={firstIncomplete === 3}
      >
        <SalaryTemplates
          templates={templates}
          onCreateTemplate={() => {
            setEditingTemplate(null);
            setIsCreateTemplateOpen(true);
          }}
          onEditTemplate={handleEditTemplate}
          onDeleteTemplate={handleDeleteTemplate}
          onCreateStandardTemplate={handleCreateStandardTemplate}
          isCreatingStandard={isCreatingTemplate}
          canCreateStandard={components.some((c) => c.is_active)}
        />
      </Accordion>

      {hasUnsavedChanges && (
        <div className={styles.saveBar} role="region" aria-label="Unsaved changes">
          <span>
            {!settings || !pfConfig
              ? 'Save the pay schedule and PF settings to start running payroll.'
              : 'You have unsaved changes.'}
          </span>
          <div className={styles.saveBarActions}>
            {(cycleEdits || pfEdits) && (
              <Button variant="outline" onClick={discardChanges} disabled={isSaving}>
                Discard
              </Button>
            )}
            <Button onClick={handleSaveAll} isLoading={isSaving}>
              Save changes
            </Button>
          </div>
        </div>
      )}

      <AddComponentModal
        key={`component-${editingComponent?.id || 'new'}-${isAddComponentOpen}`}
        isOpen={isAddComponentOpen}
        onClose={() => {
          setIsAddComponentOpen(false);
          setEditingComponent(null);
        }}
        onSave={handleAddComponent}
        initialData={editingComponent}
        availableComponents={components}
        isSaving={isCreatingComponent || isUpdatingComponent}
      />

      <CreateSalaryTemplateModal
        key={`template-${editingTemplate?.id || 'new'}-${isCreateTemplateOpen}`}
        isOpen={isCreateTemplateOpen}
        onClose={() => {
          setIsCreateTemplateOpen(false);
          setEditingTemplate(null);
        }}
        onSave={handleCreateTemplate}
        availableComponents={components}
        initialData={editingTemplate}
        isSaving={isCreatingTemplate || isUpdatingTemplate}
      />

      <WarningModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setComponentToDelete(null);
        }}
        title="Delete salary component?"
        description={
          <>
            Are you sure you want to delete <strong>{componentToDelete?.name}</strong>? This can't
            be undone.
          </>
        }
        actionLabel="Delete"
        onAction={confirmDeleteComponent}
        isActionLoading={isDeletingComponent}
      />

      <AlertModal
        isOpen={isAlertModalOpen}
        onClose={() => {
          setIsAlertModalOpen(false);
          setDependentNames([]);
        }}
        title="Can't delete this component"
        alertMessage="This component cannot be deleted because other components are dependent on it."
        description={
          <>
            The following components are currently calculated as a percentage of this component:
            <ul style={{ marginTop: '0.75rem', paddingLeft: '1.25rem', listStyleType: 'disc' }}>
              {dependentNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            Please update or remove these dependent components first.
          </>
        }
        actionLabel="Close"
        onAction={() => {
          setIsAlertModalOpen(false);
          setDependentNames([]);
        }}
      />

      <WarningModal
        isOpen={isDeleteTemplateModalOpen}
        onClose={() => {
          setIsDeleteTemplateModalOpen(false);
          setTemplateToDelete(null);
        }}
        title="Delete salary template?"
        description={
          <>
            Are you sure you want to delete <strong>{templateToDelete?.name}</strong>? This can't be
            undone.
          </>
        }
        actionLabel="Delete"
        onAction={confirmDeleteTemplate}
        isActionLoading={isDeletingTemplate}
      />
    </div>
  );
};

export default PayrollConfigPage;
