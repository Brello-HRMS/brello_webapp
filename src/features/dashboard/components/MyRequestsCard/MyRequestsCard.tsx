import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarX, ClipboardList, Receipt } from 'lucide-react';

import { leaveRequestApi } from '../../../leave/api/leaveRequestApi';
import { getMyReimbursements } from '../../../reimbursement/api/reimbursementApi';

import styles from './MyRequestsCard.module.scss';

interface RequestRow {
  id: string;
  kind: 'leave' | 'expense';
  title: string;
  status: string;
  createdAt: string;
  path: string;
}

const LIMIT = 4;

const toTone = (status: string): 'pending' | 'approved' | 'rejected' | 'neutral' => {
  const s = status.toUpperCase();
  if (s === 'PENDING') return 'pending';
  if (s === 'APPROVED') return 'approved';
  if (s === 'REJECTED') return 'rejected';
  return 'neutral';
};

const toLabel = (status: string) => {
  const s = status.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const formatRange = (from: string, to: string) => {
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
};

/** The employee's latest leave and expense requests with their status. */
export const MyRequestsCard: React.FC = () => {
  const navigate = useNavigate();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['dashboard', 'my-requests'],
    queryFn: async (): Promise<RequestRow[]> => {
      const [leaves, expenses] = await Promise.allSettled([
        leaveRequestApi.listMine({ page: 1, limit: LIMIT }),
        getMyReimbursements({ page: 1, limit: LIMIT, sort: 'desc' }),
      ]);
      const out: RequestRow[] = [];
      if (leaves.status === 'fulfilled') {
        for (const l of leaves.value?.data?.data ?? []) {
          out.push({
            id: `leave-${l.id}`,
            kind: 'leave',
            title: `${l.leave_type_name ?? 'Leave'} · ${formatRange(l.from_date, l.to_date)}`,
            status: l.status,
            createdAt: l.created_at ?? l.from_date,
            path: '/leave/me',
          });
        }
      }
      if (expenses.status === 'fulfilled') {
        for (const r of expenses.value?.items ?? []) {
          out.push({
            id: `expense-${r.id}`,
            kind: 'expense',
            title: r.title,
            status: r.reimb_status,
            createdAt: r.created_at,
            path: '/reimbursement/me',
          });
        }
      }
      return out
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, LIMIT);
    },
    staleTime: 60_000,
    retry: false,
  });

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.iconWrap}>
          <ClipboardList size={18} strokeWidth={1.8} />
        </span>
        <div>
          <div className={styles.title}>My requests</div>
          <div className={styles.subtitle}>Your latest leave and expense requests</div>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.empty}>Loading…</div>
      ) : rows.length === 0 ? (
        <div className={styles.empty}>You have no requests yet</div>
      ) : (
        <ul className={styles.list}>
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" className={styles.item} onClick={() => navigate(row.path)}>
                <span className={styles.itemIcon}>
                  {row.kind === 'leave' ? <CalendarX size={16} /> : <Receipt size={16} />}
                </span>
                <span className={styles.itemTitle}>{row.title}</span>
                <span className={`${styles.badge} ${styles[toTone(row.status)]}`}>
                  {toLabel(row.status)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
