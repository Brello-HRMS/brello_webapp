import React, { useState } from 'react';
import { Package, ShieldCheck, X } from 'lucide-react';

import { Button, Select, WarningModal } from '../../../../../components/common';
import { Input } from '../../../../../components/ui/Input/Input';
import { useRoles } from '../../../../../hooks/useRoles';
import { useEmployeeMutations } from '../../../hooks/useEmployeeMutations';
import { SectionCard } from '../../ProfileSections/SectionCard';
import sectionStyles from '../../ProfileSections/ProfileSections.module.scss';

import type { EmployeeDetail } from '../../../types/employeeType';

interface AccessCardProps {
  employee: EmployeeDetail;
  canEdit: boolean;
  /** Show "remove" on assets (admins with delete access) */
  canDelete?: boolean;
}

/**
 * Roles (what they can do in Brello) and assets (equipment they hold).
 * New employees get the standard Employee role automatically.
 */
export const AccessCard: React.FC<AccessCardProps> = ({ employee, canEdit, canDelete = false }) => {
  const [mode, setMode] = useState<'role' | 'asset' | null>(null);
  const [roleId, setRoleId] = useState('');
  const [asset, setAsset] = useState('');
  const [assetToRemove, setAssetToRemove] = useState<{ id: string; name: string } | null>(null);
  const { updateAccess, deleteAsset } = useEmployeeMutations(employee.id);
  const { data: rolesRes } = useRoles();

  const roles = employee.roles ?? [];
  const assets = employee.assets ?? [];
  const assignedRoleIds = new Set(roles.map((r) => r.id));
  const roleOptions = (
    (Array.isArray(rolesRes?.data?.data) ? rolesRes.data.data : []) as Array<{
      id: string;
      name: string;
    }>
  )
    .filter((r) => !assignedRoleIds.has(r.id))
    .map((r) => ({ label: r.name, value: r.id }));

  const close = () => {
    setMode(null);
    setRoleId('');
    setAsset('');
  };

  const addRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleId) return;
    updateAccess.mutate({ roleId }, { onSuccess: close });
  };

  const addAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const name = asset.trim();
    if (!name || assets.some((a) => a.name.toLowerCase() === name.toLowerCase())) return;
    // The API appends: send only the new asset
    updateAccess.mutate({ assignedAssets: [name] }, { onSuccess: close });
  };

  return (
    <SectionCard title="Access and assets">
      <div className={sectionStyles.form}>
        <div>
          <span className={sectionStyles.fieldLabel}>Roles</span>
          <div className={sectionStyles.chips}>
            {roles.length === 0 ? (
              <span className={sectionStyles.empty}>Employee (default)</span>
            ) : (
              roles.map((r) => (
                <span key={r.id} className={sectionStyles.chip}>
                  <ShieldCheck size={13} aria-hidden /> {r.name}
                </span>
              ))
            )}
          </div>
          {mode === 'role' ? (
            <form className={sectionStyles.inlineAdd} onSubmit={addRole}>
              <Select
                options={roleOptions}
                value={roleId}
                onChange={(v) => setRoleId(String(v))}
                placeholder="Select a role"
              />
              <Button type="button" variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!roleId}
                isLoading={updateAccess.isPending}
              >
                Add
              </Button>
            </form>
          ) : (
            canEdit &&
            mode === null && (
              <button
                type="button"
                className={sectionStyles.headerAction}
                onClick={() => setMode('role')}
              >
                + Add role
              </button>
            )
          )}
        </div>

        <div>
          <span className={sectionStyles.fieldLabel}>Assets</span>
          <div className={sectionStyles.chips}>
            {assets.length === 0 ? (
              <span className={sectionStyles.empty}>No assets assigned.</span>
            ) : (
              assets.map((a) => (
                <span key={a.id} className={sectionStyles.chip}>
                  <Package size={13} aria-hidden /> {a.name}
                  {canDelete && (
                    <button
                      type="button"
                      className={sectionStyles.chipRemove}
                      onClick={() => setAssetToRemove({ id: a.id, name: a.name })}
                      aria-label={`Remove ${a.name}`}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>
          {mode === 'asset' ? (
            <form className={sectionStyles.inlineAdd} onSubmit={addAsset}>
              <Input
                aria-label="Asset name"
                placeholder="e.g. MacBook Pro 14"
                autoFocus
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
              />
              <Button type="button" variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!asset.trim()}
                isLoading={updateAccess.isPending}
              >
                Add
              </Button>
            </form>
          ) : (
            canEdit &&
            mode === null && (
              <button
                type="button"
                className={sectionStyles.headerAction}
                onClick={() => setMode('asset')}
              >
                + Add asset
              </button>
            )
          )}
        </div>
      </div>

      <WarningModal
        isOpen={!!assetToRemove}
        onClose={() => setAssetToRemove(null)}
        title="Remove this asset?"
        description={
          assetToRemove
            ? `${assetToRemove.name} will no longer be listed as assigned to ${employee.firstName}.`
            : ''
        }
        actionLabel="Remove"
        isActionLoading={deleteAsset.isPending}
        onAction={() => {
          if (!assetToRemove) return;
          deleteAsset.mutate(assetToRemove.id, { onSuccess: () => setAssetToRemove(null) });
        }}
      />
    </SectionCard>
  );
};
