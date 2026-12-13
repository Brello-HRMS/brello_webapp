import React, { useMemo, useState } from 'react';
import { Calendar, Users, Lock, Anchor } from 'lucide-react';

import {
  PageHeader,
  Accordion,
  Button,
  ListControls,
  NoDataFound,
  AlertModal,
} from '../../components/common';
import { useGroupedPolicies } from '../../features/policies/hooks/useGroupedPolicies';
import { useDeletePolicy } from '../../features/policies/hooks/useDeletePolicy';
import { useCreatePolicy } from '../../features/policies/hooks/useCreatePolicy';
import { useUpdatePolicy } from '../../features/policies/hooks/useUpdatePolicy';
import { usePolicyById } from '../../features/policies/hooks/usePolicyById';
import { PolicyAccordionItem } from '../../features/policies/components/PolicyAccordionItem/PolicyAccordionItem';
import { CreatePolicyDialog } from '../../features/policies/components/CreatePolicyDialog/CreatePolicyDialog';
import { PolicyCreatedModal } from '../../features/policies/components/PolicyCreatedModal/PolicyCreatedModal';
import { PolicyViewDialog } from '../../features/policies/components/PolicyViewDialog/PolicyViewDialog';
import no_department from '../../assets/svg/department/no_department_found.svg';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode } from '../../enum/modules';

import styles from './PoliciesPage.module.scss';

import type { Policy, PolicyFormData } from '../../features/policies/types/policyType';

// Map API icon names → lucide icons + style
const ICON_MAP: Record<string, React.ReactElement> = {
  calendar: <Calendar size={20} />,
  users: <Users size={20} />,
  lock: <Lock size={20} />,
  people: <Users size={20} />,
  description: <Lock size={20} />,
};

const ICON_STYLE_MAP: Record<string, { backgroundColor: string; color: string }> = {
  calendar: { backgroundColor: '#eefcf5', color: '#16b364' },
  users: { backgroundColor: '#fdf4ec', color: '#e58728' },
  people: { backgroundColor: '#fdf4ec', color: '#e58728' },
  lock: { backgroundColor: '#f4f3ff', color: '#7a5af8' },
  description: { backgroundColor: '#f4f3ff', color: '#7a5af8' },
};

const DEFAULT_ICON = <Anchor size={20} />;
const DEFAULT_STYLE = { backgroundColor: '#f4f3ff', color: '#7a5af8' };

const SORT_OPTIONS = [
  { label: 'Newest first', value: 'newest' },
  { label: 'Alphabetical A–Z', value: 'asc' },
  { label: 'Alphabetical Z–A', value: 'desc' },
];

const PoliciesPage = () => {
  const { data: groups = [], isLoading } = useGroupedPolicies();
  const { mutate: deletePolicyMutation, isPending: isDeleting } = useDeletePolicy();
  const { mutateAsync: createPolicyMutationAsync, isPending: isCreating } = useCreatePolicy();
  const {
    mutateAsync: updatePolicyMutationAsync,
    mutate: updatePolicyMutation,
    isPending: isUpdating,
  } = useUpdatePolicy();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<string>('newest');

  const [createOpen, setCreateOpen] = useState(false);
  const [createdPolicy, setCreatedPolicy] = useState<Policy | PolicyFormData | null>(null);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [viewPolicy, setViewPolicy] = useState<Policy | null>(null);
  const [deletePolicy, setDeletePolicy] = useState<Policy | null>(null);

  const { data: fullPolicy, isLoading: isLoadingDetails } = usePolicyById(selectedPolicyId);

  const filteredGroups = useMemo(() => {
    const lowerQuery = searchQuery.toLowerCase();

    const result = groups
      .map((group) => {
        const matchGroupName = (group.name || '').toLowerCase().includes(lowerQuery);
        const filteredPolicies = searchQuery
          ? group.policies.filter(
              (p) =>
                (p.title || '').toLowerCase().includes(lowerQuery) ||
                (p.description || '').toLowerCase().includes(lowerQuery),
            )
          : group.policies;

        const policies = [...(matchGroupName || !searchQuery ? group.policies : filteredPolicies)];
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

  const handleCreateSuccess = async (data: PolicyFormData) => {
    const res = await createPolicyMutationAsync({
      title: data.title,
      description: data.description,
      type_id: data.policyType,
      content: data.content,
      status: 'ACTIVE',
    });
    const created = (res as unknown as { data?: Policy })?.data ?? (res as unknown as Policy);
    setCreateOpen(false);
    setCreatedPolicy(created?.id ? created : data);
  };

  const handleViewFromModal = () => {
    if (!createdPolicy) return;
    if ('id' in createdPolicy && createdPolicy.id && createdPolicy.id !== 'new') {
      setSelectedPolicyId(createdPolicy.id);
      setViewPolicy(createdPolicy);
      setCreatedPolicy(null);
      return;
    }
    const formCreated = createdPolicy as PolicyFormData;
    const fallbackPolicy: Policy = {
      id: 'new',
      title: formCreated.title,
      description: formCreated.description,
      type_id: formCreated.policyType,
      content: formCreated.content,
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setCreatedPolicy(null);
    setViewPolicy(fallbackPolicy);
  };

  const handleDeleteConfirm = () => {
    if (!deletePolicy) return;
    deletePolicyMutation(deletePolicy.id, {
      onSuccess: () => setDeletePolicy(null),
    });
  };

  const handleDeactivate = (policy: Policy) => {
    updatePolicyMutation({
      id: policy.id,
      params: { status: 'INACTIVE' },
    });
  };

  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasActivateAccess } = useModuleAccess([
    ModuleCode.ORG_POLICIES,
    ModuleCode.EMP_POLICY,
  ]);

  if (!isLoading && groups.length === 0) {
    return (
      <>
        <NoDataFound
          title="No Policies Added Yet"
          description={
            hasCreateAccess
              ? "Set up your first policy to ensure your team is aligned with the company's guidelines."
              : 'Company policies will appear here once published by HR.'
          }
          noDataImage={no_department}
          noDataImageAlt="No Policies Found"
          buttonText={hasCreateAccess ? 'Add New Policy' : undefined}
          onButtonClick={hasCreateAccess ? () => setCreateOpen(true) : undefined}
          showButtonIcon={hasCreateAccess}
        />
        <CreatePolicyDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSuccess={handleCreateSuccess}
        />
        {createdPolicy && (
          <PolicyCreatedModal
            isOpen={!!createdPolicy}
            policyTitle={createdPolicy.title}
            onClose={() => setCreatedPolicy(null)}
            onViewPolicy={handleViewFromModal}
            onCreateAnother={() => {
              setCreatedPolicy(null);
              setCreateOpen(true);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className={`${styles.container} ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title="Policy"
        subtitle="Manage and view company policies."
        actions={
          hasCreateAccess && (
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              Add policy
            </Button>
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
        sortOptions={SORT_OPTIONS}
        selectedSort={sortBy}
        onSortChange={(val) => setSortBy(val)}
      />

      <div className={styles.content}>
        {filteredGroups.map((group) => (
          <Accordion
            key={group.id}
            title={group.name}
            icon={ICON_MAP[group.icon] || DEFAULT_ICON}
            iconWrapperStyle={ICON_STYLE_MAP[group.icon] || DEFAULT_STYLE}
            badge={`${group.policies.length} ${group.policies.length === 1 ? 'policy' : 'policies'}`}
            defaultExpanded={true}
          >
            <div className={styles.accordionContent}>
              {group.policies.map((policy) => (
                <PolicyAccordionItem
                  key={policy.id}
                  policy={policy}
                  canEdit={hasEditAccess}
                  onEdit={(p) => {
                    setSelectedPolicyId(p.id);
                    setViewPolicy(p);
                  }}
                  onDelete={hasDeleteAccess ? (p) => setDeletePolicy(p) : undefined}
                />
              ))}
              {group.policies.length === 0 && (
                <div className={styles.emptyCategory}>
                  No policies found matching your search in this category.
                </div>
              )}
            </div>
          </Accordion>
        ))}

        {filteredGroups.length === 0 && searchQuery && (
          <NoDataFound
            title="No Policies Found"
            description="We couldn't find any policy matching your search. Try adjusting your query."
            noDataImage={no_department}
            noDataImageAlt="No Policies Found"
          />
        )}
      </div>

      {/* Create Policy Dialog */}
      <CreatePolicyDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={handleCreateSuccess}
        isSaving={isCreating}
      />

      {/* Policy Created Success Modal */}
      {createdPolicy && (
        <PolicyCreatedModal
          isOpen={!!createdPolicy}
          policyTitle={createdPolicy.title}
          onClose={() => setCreatedPolicy(null)}
          onViewPolicy={handleViewFromModal}
          onCreateAnother={() => {
            setCreatedPolicy(null);
            setCreateOpen(true);
          }}
        />
      )}

      {/* Policy View Dialog */}
      <PolicyViewDialog
        key={(fullPolicy || viewPolicy)?.id}
        open={!!viewPolicy}
        policy={fullPolicy || viewPolicy}
        onClose={() => {
          setViewPolicy(null);
          setSelectedPolicyId(null);
        }}
        onEdit={
          hasEditAccess
            ? async (updatedPolicy) => {
                await updatePolicyMutationAsync({
                  id: updatedPolicy.id,
                  params: {
                    title: updatedPolicy.title,
                    content: updatedPolicy.content,
                  },
                });
              }
            : undefined
        }
        onDeactivate={hasActivateAccess ? handleDeactivate : undefined}
        isDeactivating={isUpdating}
        isUpdating={isUpdating}
        isLoading={isLoadingDetails}
      />

      {/* Delete Confirmation */}
      <AlertModal
        isOpen={!!deletePolicy}
        onClose={() => setDeletePolicy(null)}
        title="Delete Policy"
        alertMessage={`You are about to delete "${deletePolicy?.title}"`}
        description="This action cannot be undone. The policy will be permanently removed."
        actionLabel="Delete Policy"
        actionVariant="danger"
        onAction={handleDeleteConfirm}
        onCancel={() => setDeletePolicy(null)}
        cancelLabel="Cancel"
        isActionLoading={isDeleting}
      />
    </div>
  );
};

export default PoliciesPage;
