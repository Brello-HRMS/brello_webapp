import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import { Button, DataTable, ErrorState, WarningModal } from '../../../../components/common';
import { StatusBadge } from '../../../../components/common/StatusBadge/StatusBadge';
import { Status } from '../../../../types/common';
import { RowMenu } from '../../components/RowMenu';
import { useRules } from '../hooks/useRules';
import { useShifts } from '../hooks/useShifts';
import { useWeeklyOffs } from '../hooks/useWeeklyOffs';

import styles from './PoliciesView.module.scss';

import type { IRule, IShift, IWeeklyOff } from '../types/setupTypes';
import type { ColumnDef } from '@tanstack/react-table';

const SAT_LABELS: Record<string, string> = {
  ODD_OFF: '1st, 3rd & 5th Sat',
  EVEN_OFF: '2nd & 4th Sat',
};

const DAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** "Sat, Sun off" style summary of a weekly-off pattern. */
const describeDaysOff = (weeklyOff?: IWeeklyOff): string => {
  if (!weeklyOff) return '—';
  const days = (weeklyOff.days ?? [])
    .map((d) => d.toUpperCase())
    .filter((d) => d !== 'SATURDAY')
    .sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b))
    .map((d) => d.charAt(0) + d.slice(1, 3).toLowerCase());
  const rule = weeklyOff.saturday_rule;
  const hasSaturdayOff =
    rule === 'ALL_OFF' ||
    (!rule && (weeklyOff.days ?? []).some((d) => d.toUpperCase() === 'SATURDAY'));
  if (hasSaturdayOff) days.unshift('Sat');
  else if (rule === 'CUSTOM' && weeklyOff.saturday_off_weeks?.length) {
    const labels = ['1st', '2nd', '3rd', '4th', '5th'];
    days.unshift(`${weeklyOff.saturday_off_weeks.map((w) => labels[w - 1]).join(', ')} Sat`);
  } else if (rule && SAT_LABELS[rule]) days.unshift(SAT_LABELS[rule]);
  return days.length === 0 ? 'No days off' : `${days.join(', ')} off`;
};

const describeHours = (shift?: IShift): string => {
  if (!shift) return '—';
  const start = shift.start_time?.slice(0, 5);
  const end = shift.end_time?.slice(0, 5);
  return `${start}–${end}${end < start ? ' (next day)' : ''}`;
};

interface PoliciesViewProps {
  onCreate: () => void;
  onEdit: (rule: IRule) => void;
}

/** Attendance policies (rule + its shift + weekly offs) as one list. */
export const PoliciesView: React.FC<PoliciesViewProps> = ({ onCreate, onEdit }) => {
  const { rules, isLoading, error, refetch, deleteRule, isDeleting } = useRules();
  const { shifts } = useShifts();
  const { weeklyOffs } = useWeeklyOffs();
  const [ruleToDelete, setRuleToDelete] = useState<IRule | null>(null);

  const columns = useMemo<ColumnDef<IRule>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Policy',
        cell: (info) => (
          <span className={styles.name}>
            {info.row.original.name}
            {info.row.original.is_default && (
              <span
                className={styles.defaultTag}
                title="Covers everyone who isn't on another policy, including new joiners"
              >
                Default
              </span>
            )}
          </span>
        ),
      },
      {
        id: 'hours',
        header: 'Hours',
        cell: (info) => describeHours(shifts.find((s) => s.id === info.row.original.shift_id)),
      },
      {
        id: 'days_off',
        header: 'Days off',
        cell: (info) =>
          describeDaysOff(weeklyOffs.find((w) => w.id === info.row.original.weekly_off_id)),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: (info) => <StatusBadge status={info.getValue() as Status} />,
      },
      {
        id: 'actions',
        header: '',
        cell: (info) => (
          <RowMenu
            label={`Actions for ${info.row.original.name}`}
            items={[
              {
                title: 'Edit',
                icon: <Pencil size={14} />,
                action: () => onEdit(info.row.original),
              },
              {
                title: 'Delete',
                icon: <Trash2 size={14} />,
                className: styles.dangerItem,
                action: () => setRuleToDelete(info.row.original),
              },
            ]}
          />
        ),
      },
    ],
    [shifts, weeklyOffs, onEdit],
  );

  if (error) {
    return (
      <ErrorState
        title="Couldn't load attendance policies"
        description="Check your connection and try again."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className={styles.container}>
      <DataTable
        columns={columns}
        data={rules}
        rowIdField="id"
        isLoading={isLoading}
        onRowClick={onEdit}
        emptyMessage={
          <div className={styles.empty}>
            <strong>No attendance policy yet</strong>
            <span>
              Start with 9:00–18:00, Monday to Friday, Saturday and Sunday off — you can change any
              of it.
            </span>
            <Button variant="primary" onClick={onCreate}>
              <Plus size={16} />
              Create policy
            </Button>
          </div>
        }
      />

      <WarningModal
        isOpen={!!ruleToDelete}
        onClose={() => setRuleToDelete(null)}
        title="Delete attendance policy?"
        description={
          ruleToDelete?.is_default
            ? `"${ruleToDelete.name}" is the default policy. Anyone not on another policy will have no working hours or days off until you add them to one.`
            : rules.some((r) => r.is_default && r.id !== ruleToDelete?.id)
              ? `Employees on "${ruleToDelete?.name ?? ''}" will move to the default policy.`
              : `Employees on "${ruleToDelete?.name ?? ''}" will no longer have working hours or days off set until you add them to another policy.`
        }
        actionLabel="Delete"
        isActionLoading={isDeleting}
        onAction={async () => {
          if (!ruleToDelete) return;
          try {
            await deleteRule(ruleToDelete.id);
          } catch {
            /* toast in hook */
          }
          setRuleToDelete(null);
        }}
      />
    </div>
  );
};

export default PoliciesView;
