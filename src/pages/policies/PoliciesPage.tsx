import { useMemo, useState } from 'react';
import { Plus, Tags } from 'lucide-react';

import {
  PageHeader,
  Accordion,
  Button,
  ListControls,
  NoDataFound,
  WarningModal,
  ErrorState,
} from '../../components/common';
import { useGroupedPolicies } from '../../features/policies/hooks/useGroupedPolicies';
import { useDeletePolicy } from '../../features/policies/hooks/useDeletePolicy';
import { useCreatePolicy } from '../../features/policies/hooks/useCreatePolicy';
import { useUpdatePolicy } from '../../features/policies/hooks/useUpdatePolicy';
import { usePolicyById } from '../../features/policies/hooks/usePolicyById';
import { PolicyAccordionItem } from '../../features/policies/components/PolicyAccordionItem/PolicyAccordionItem';
import { CreatePolicyDialog } from '../../features/policies/components/CreatePolicyDialog/CreatePolicyDialog';
import { PolicyViewDialog } from '../../features/policies/components/PolicyViewDialog/PolicyViewDialog';
import { ManageCategoriesDialog } from '../../features/policies/components/ManageCategoriesDialog/ManageCategoriesDialog';
import { getCategoryIcon, getCategoryIconStyle } from '../../features/policies/utils/categoryIcon';
import { showToast } from '../../features/ToastFeature/ShowToast';
import no_department from '../../assets/svg/department/no_department_found.svg';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './PoliciesPage.module.scss';

import type { Policy, PolicyFormData } from '../../features/policies/types/policyType';

const SORT_OPTIONS = [
  { label: 'Newest first', value: 'newest' },
  { label: 'Alphabetical A–Z', value: 'asc' },
  { label: 'Alphabetical Z–A', value: 'desc' },
];

type PanelMode = 'view' | 'edit';

const PoliciesPage = () => {
  const { data: groups = [], isLoading, isError, refetch } = useGroupedPolicies();
  const { mutate: deletePolicyMutation, isPending: isDeleting } = useDeletePolicy();
  const { mutateAsync: createPolicyAsync, isPending: isCreating } = useCreatePolicy({
    silent: true,
  });
  const { mutateAsync: updatePolicyAsync, isPending: isUpdating } = useUpdatePolicy();
  const { mutate: setPolicyStatus, isPending: isTogglingStatus } = useUpdatePolicy({
    silent: true,
  });

  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasActivateAccess } = useModuleAccess([
    ModuleCode.ORG_POLICIES,
    ModuleCode.EMP_POLICY,
  ]);
  const canManage = hasCreateAccess || hasEditAccess;

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<string>('newest');

  const [createOpen, setCreateOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  // The policy open in the side panel: read-only view or the edit form
  const [active, setActive] = useState<{ policy: Policy; mode: PanelMode } | null>(null);
  const [deletePolicy, setDeletePolicy] = useState<Policy | null>(null);

  const { data: fullPolicy, isLoading: isLoadingDetails } = usePolicyById(
    active?.policy.id ?? null,
  );
  const activePolicy = (fullPolicy as Policy | null | undefined) || active?.policy || null;

  const policyCounts = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, g.policies.length])),
    [groups],
  );

  const filteredGroups = useMemo(() => {
    const lowerQuery = searchQuery.trim().toLowerCase();

    const result = groups
      .map((group) => {
        const matchGroupName = (group.name || '').toLowerCase().includes(lowerQuery);
        const policies =
          !lowerQuery || matchGroupName
            ? [...group.policies]
            : group.policies.filter(
                (p) =>
                  (p.title || '').toLowerCase().includes(lowerQuery) ||
                  (p.description || '').toLowerCase().includes(lowerQuery),
              );

        if (sortBy === 'asc') policies.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
        if (sortBy === 'desc')
          policies.sort((a, b) => (b.title || '').localeCompare(a.title || ''));

        return { ...group, policies };
      })
      .filter((g) => g.policies.length > 0);

    if (sortBy === 'asc') result.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'desc') result.sort((a, b) => b.name.localeCompare(a.name));

    return result;
  }, [groups, searchQuery, sortBy]);

  const openView = (policy: Policy) => setActive({ policy, mode: 'view' });
  const openEdit = (policy: Policy) => setActive({ policy, mode: 'edit' });
  const closePanel = () => setActive(null);

  const handleCreate = async (data: PolicyFormData) => {
    const res = await createPolicyAsync({
      title: data.title,
      description: data.description,
      type_id: data.policyType,
      content: data.content,
      status: 'ACTIVE',
    });
    const created = (res as unknown as { data?: Policy })?.data ?? (res as unknown as Policy);
    setCreateOpen(false);
    showToast(
      `"${data.title}" published`,
      'success',
      created?.id ? { label: 'View', onClick: () => openView(created) } : undefined,
    );
  };

  const handleEdit = async (data: PolicyFormData) => {
    if (!active) return;
    await updatePolicyAsync({
      id: active.policy.id,
      params: {
        title: data.title,
        description: data.description,
        type_id: data.policyType,
        content: data.content,
      },
    });
    closePanel();
  };

  const handleToggleStatus = (policy: Policy) => {
    const next = policy.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
    setPolicyStatus(
      { id: policy.id, params: { status: next } },
      {
        onSuccess: () => {
          setActive((cur) =>
            cur?.policy.id === policy.id
              ? { ...cur, policy: { ...cur.policy, status: next } }
              : cur,
          );
          if (next === 'INACTIVE') {
            showToast(`"${policy.title}" deactivated — employees can't see it`, 'success', {
              label: 'Undo',
              onClick: () => setPolicyStatus({ id: policy.id, params: { status: 'ACTIVE' } }),
            });
          } else {
            showToast(`"${policy.title}" is active again`, 'success');
          }
        },
      },
    );
  };

  const handleDeleteConfirm = () => {
    if (!deletePolicy) return;
    deletePolicyMutation(deletePolicy.id, {
      onSuccess: () => {
        if (active?.policy.id === deletePolicy.id) closePanel();
        setDeletePolicy(null);
      },
    });
  };

  const dialogs = (
    <>
      <CreatePolicyDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={handleCreate}
        isSaving={isCreating}
      />

      <CreatePolicyDialog
        open={active?.mode === 'edit'}
        policy={active?.mode === 'edit' ? activePolicy : null}
        onClose={closePanel}
        onSuccess={handleEdit}
        isSaving={isUpdating}
      />

      <PolicyViewDialog
        open={active?.mode === 'view'}
        policy={active?.mode === 'view' ? activePolicy : null}
        onClose={closePanel}
        onEdit={hasEditAccess ? openEdit : undefined}
        onToggleStatus={hasActivateAccess ? handleToggleStatus : undefined}
        isTogglingStatus={isTogglingStatus}
        isLoading={isLoadingDetails && !active?.policy.content}
      />

      {canManage && (
        <ManageCategoriesDialog
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          policyCounts={policyCounts}
        />
      )}

      <WarningModal
        isOpen={!!deletePolicy}
        onClose={() => setDeletePolicy(null)}
        title="Delete policy?"
        description={`"${deletePolicy?.title}" will be removed for everyone. This can't be undone — deactivate it instead if you may need it again.`}
        actionLabel="Delete policy"
        onAction={handleDeleteConfirm}
        isActionLoading={isDeleting}
      />
    </>
  );

  if (isError && groups.length === 0) {
    return (
      <div className={styles.container}>
        <PageHeader title="Policies" />
        <ErrorState
          title="Couldn't load policies"
          onRetry={() => {
            void refetch();
          }}
        />
      </div>
    );
  }

  if (!isLoading && groups.length === 0) {
    return (
      <>
        <NoDataFound
          title="No policies yet"
          description={
            hasCreateAccess
              ? "Add your first policy so everyone knows the company's guidelines."
              : 'Company policies will appear here once HR publishes them.'
          }
          noDataImage={no_department}
          noDataImageAlt="No policies"
          buttonText={hasCreateAccess ? 'Add policy' : undefined}
          onButtonClick={hasCreateAccess ? () => setCreateOpen(true) : undefined}
          showButtonIcon={hasCreateAccess}
        />
        {dialogs}
      </>
    );
  }

  return (
    <div className={`${styles.container} ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title="Policies"
        subtitle={canManage ? 'Manage company policies.' : 'Company policies that apply to you.'}
        actions={
          canManage && (
            <>
              <Button variant="secondary" onClick={() => setManageOpen(true)}>
                <Tags size={16} />
                Manage categories
              </Button>
              {hasCreateAccess && (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus size={16} />
                  Add policy
                </Button>
              )}
            </>
          )
        }
      />

      <ListControls
        searchPlaceholder="Search policies..."
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewType="grid"
        onViewTypeChange={() => {}}
        showViewSwitcher={false}
        showSort={canManage}
        sortOptions={canManage ? SORT_OPTIONS : undefined}
        selectedSort={sortBy}
        onSortChange={(val) => setSortBy(val)}
      />

      <div className={styles.content}>
        {filteredGroups.map((group) => (
          <Accordion
            key={group.id}
            title={group.name}
            icon={getCategoryIcon(group.icon)}
            iconWrapperStyle={getCategoryIconStyle(group.icon)}
            badge={`${group.policies.length} ${group.policies.length === 1 ? 'policy' : 'policies'}`}
            defaultExpanded={true}
          >
            <div className={styles.accordionContent}>
              {group.policies.map((policy) => (
                <PolicyAccordionItem
                  key={policy.id}
                  policy={policy}
                  onOpen={openView}
                  onEdit={hasEditAccess ? openEdit : undefined}
                  onToggleStatus={hasActivateAccess ? handleToggleStatus : undefined}
                  onDelete={hasDeleteAccess ? (p) => setDeletePolicy(p) : undefined}
                />
              ))}
            </div>
          </Accordion>
        ))}

        {filteredGroups.length === 0 && searchQuery && (
          <NoDataFound
            title="No matching policies"
            description={`Nothing matches "${searchQuery}".`}
            noDataImage={no_department}
            noDataImageAlt="No matching policies"
            buttonText="Clear search"
            onButtonClick={() => setSearchQuery('')}
            showButtonIcon={false}
          />
        )}
      </div>

      {dialogs}
    </div>
  );
};

export default PoliciesPage;
