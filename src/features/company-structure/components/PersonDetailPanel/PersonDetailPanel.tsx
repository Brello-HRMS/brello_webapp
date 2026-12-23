import { useMemo, useState } from 'react';
import { Mail, Phone, Users, X, ChevronRight, ExternalLink, UserCog } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Button } from '../../../../components/common';
import { ManagerSelect } from '../../../employee/components/ManagerSelect/ManagerSelect';
import { useChangeManager } from '../../hooks/useChangeManager';
import { PersonCard } from '../PersonCard/PersonCard';
import { getAvatarColor, getInitials } from '../../utils/personUtils';

import styles from './PersonDetailPanel.module.scss';

import type { HierarchyNode } from '../../types/hierarchyType';

interface PersonDetailPanelProps {
  node: HierarchyNode;
  /** Manager chain, direct manager first → top last. */
  managers: HierarchyNode[];
  onClose: () => void;
  onSelect: (node: HierarchyNode) => void;
  /** Show "Open profile" (admins with access to employee profiles) */
  canOpenProfile?: boolean;
  /** Show "Change manager" (admins who can edit employees) */
  canChangeManager?: boolean;
}

/** Everyone in a subtree: they can't become the person's manager (it would make a loop). */
const collectIds = (node: HierarchyNode, into: string[] = []): string[] => {
  into.push(node.id);
  node.children.forEach((c) => collectIds(c, into));
  return into;
};

export const PersonDetailPanel = ({
  node,
  managers,
  onClose,
  onSelect,
  canOpenProfile = false,
  canChangeManager = false,
}: PersonDetailPanelProps) => {
  const reportingLine = [...managers].reverse(); // top → direct manager
  const navigate = useNavigate();
  const [isChangingManager, setIsChangingManager] = useState(false);
  const [managerId, setManagerId] = useState(node.reportsToId ?? '');
  const { mutate: changeManager, isPending } = useChangeManager();
  const excludeIds = useMemo(() => collectIds(node), [node]);

  const startChange = () => {
    setManagerId(node.reportsToId ?? '');
    setIsChangingManager(true);
  };

  const saveManager = () => {
    if (!managerId || managerId === node.reportsToId) {
      setIsChangingManager(false);
      return;
    }
    changeManager(
      { employeeId: node.id, managerId },
      { onSuccess: () => setIsChangingManager(false) },
    );
  };

  return (
    <aside className={styles.panel}>
      <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
        <X size={18} />
      </button>

      <div className={styles.header}>
        {node.avatar ? (
          <img className={styles.avatar} src={node.avatar} alt={node.fullName} />
        ) : (
          <span
            className={styles.avatarFallback}
            style={{ backgroundColor: getAvatarColor(node.id) }}
          >
            {getInitials(node)}
          </span>
        )}
        <h3 className={styles.name}>{node.fullName}</h3>
        <p className={styles.role}>{node.designation ?? 'No designation'}</p>
        {node.department && <span className={styles.dept}>{node.department}</span>}
      </div>

      {(canOpenProfile || canChangeManager) && !isChangingManager && (
        <div className={styles.panelActions}>
          {canOpenProfile && (
            <Button variant="secondary" onClick={() => navigate(`/employee/profile/${node.id}`)}>
              <ExternalLink size={14} />
              Open profile
            </Button>
          )}
          {canChangeManager && (
            <Button variant="secondary" onClick={startChange}>
              <UserCog size={14} />
              Change manager
            </Button>
          )}
        </div>
      )}

      {isChangingManager && (
        <div className={styles.changeManager}>
          <ManagerSelect value={managerId} onChange={setManagerId} excludeIds={excludeIds} />
          {!managerId && node.reportsToId && (
            <p className={styles.hint}>
              Removing a manager isn't supported yet. Pick a new manager instead.
            </p>
          )}
          <div className={styles.changeActions}>
            <Button
              variant="secondary"
              onClick={() => setIsChangingManager(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={saveManager}
              isLoading={isPending}
              disabled={!managerId || managerId === node.reportsToId}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      <div className={styles.contact}>
        <a className={styles.contactRow} href={`mailto:${node.email}`}>
          <Mail size={14} />
          <span>{node.email}</span>
        </a>
        {node.phone && (
          <a className={styles.contactRow} href={`tel:${node.phone}`}>
            <Phone size={14} />
            <span>{node.phone}</span>
          </a>
        )}
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{node.directReportsCount}</span>
          <span className={styles.statLabel}>Direct reports</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{node.totalReportsCount}</span>
          <span className={styles.statLabel}>Total reportees</span>
        </div>
      </div>

      {reportingLine.length > 0 && (
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Reporting line</h4>
          <div className={styles.breadcrumb}>
            {reportingLine.map((m, i) => (
              <span key={m.id} className={styles.crumbWrap}>
                <button type="button" className={styles.crumb} onClick={() => onSelect(m)}>
                  {m.fullName}
                </button>
                {i < reportingLine.length && <ChevronRight size={12} />}
              </span>
            ))}
            <span className={styles.crumbCurrent}>{node.fullName}</span>
          </div>
        </div>
      )}

      <div className={styles.section}>
        <h4 className={styles.sectionTitle}>
          <Users size={14} />
          Direct reportees ({node.directReportsCount})
        </h4>
        {node.children.length > 0 ? (
          <div className={styles.reportees}>
            {node.children.map((child) => (
              <PersonCard key={child.id} node={child} compact onClick={onSelect} />
            ))}
          </div>
        ) : (
          <p className={styles.empty}>No direct reportees.</p>
        )}
      </div>
    </aside>
  );
};
