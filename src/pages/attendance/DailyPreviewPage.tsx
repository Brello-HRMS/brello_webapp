import React, { useState } from 'react';
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Pencil,
  Trash2,
} from 'lucide-react';

import { PageHeader, ErrorState, ExcelExport, WarningModal, Button } from '../../components/common';
import { Loader } from '../../components/common/Loader/Loader';
import { getDailyPreview } from '../../features/attendance/api/attendanceApi';
import {
  useDailyPreview,
  useDeleteAttendanceRecord,
} from '../../features/attendance/hooks/useAttendance';
import { ManualEntryDrawer } from '../../features/attendance/components/ManualEntryDrawer';
import { RowMenu } from '../../features/attendance/components/RowMenu';
import {
  formatAttendanceMode,
  formatAttendanceStatus,
  getLocalIsoDate,
} from '../../features/attendance/utils/attendanceFormat';

import styles from './DailyPreviewPage.module.scss';

import type { DailyPreviewItem, DailyPreviewSummary } from '../../features/attendance/types';

const PAGE_SIZE = 20;

const DEFAULT_STATS: DailyPreviewSummary = {
  present: 0,
  absent: 0,
  late: 0,
  half_day: 0,
  on_leave: 0,
  missed_checkout: 0,
  office_in: 0,
  remote_in: 0,
  geo_violations: 0,
};

/** Stat cards double as status filters. */
const STAT_FILTERS: { status: string; label: string; key: keyof DailyPreviewSummary }[] = [
  { status: 'PRESENT', label: 'Present', key: 'present' },
  { status: 'ABSENT', label: 'Absent', key: 'absent' },
  { status: 'LATE', label: 'Late', key: 'late' },
  { status: 'HALF_DAY', label: 'Half day', key: 'half_day' },
  { status: 'ON_LEAVE', label: 'On leave', key: 'on_leave' },
  { status: 'MISSED_CHECKOUT', label: 'Missed checkout', key: 'missed_checkout' },
];

const formatDateDisplay = (dateStr: string) => {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getStatusClass = (status: string) => {
  switch (status?.toUpperCase()) {
    case 'PRESENT':
    case 'OVERTIME':
      return styles.present;
    case 'LATE':
      return styles.late;
    case 'HALF_DAY':
    case 'HALF-DAY':
      return styles.halfDay;
    case 'ABSENT':
    case 'MISSED_CHECKOUT':
      return styles.absent;
    default:
      return '';
  }
};

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

const DailyPreviewPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [currentDate, setCurrentDate] = useState(() => getLocalIsoDate());

  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DailyPreviewItem | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<DailyPreviewItem | null>(null);

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useDailyPreview({
    date: currentDate,
    search: searchTerm,
    attendance_status: statusFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const { mutate: deleteRecord, isPending: isDeleting } = useDeleteAttendanceRecord();

  const records = response?.data?.items || [];
  const stats = response?.data?.summary || DEFAULT_STATS;
  const total = response?.data?.pagination?.total || 0;
  const isFiltered = !!searchTerm || !!statusFilter;

  const openAdd = () => {
    setEditingRecord(null);
    setIsEntryOpen(true);
  };
  const openEdit = (record: DailyPreviewItem) => {
    setEditingRecord(record);
    setIsEntryOpen(true);
  };

  const toggleStatus = (status: string) => {
    setStatusFilter((current) => (current === status ? '' : status));
    setPage(1);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setPage(1);
  };

  // Export every matching row for the day, not just the visible page
  const exportRows = async () => {
    const rows: DailyPreviewItem[] = [];
    let nextPage = 1;
    for (;;) {
      const res = await getDailyPreview({
        date: currentDate,
        search: searchTerm,
        attendance_status: statusFilter || undefined,
        page: nextPage,
        limit: 200,
      });
      const items = res?.data?.items ?? [];
      rows.push(...items);
      if (items.length < 200 || rows.length >= (res?.data?.pagination?.total ?? 0)) break;
      nextPage += 1;
    }
    return rows.map((r) => ({
      Employee: r.employee.name,
      'Employee code': r.employee.emp_code ?? '',
      Department: r.employee.department ?? '',
      Date: r.date,
      'Check-in': r.check_in ?? '',
      'Check-out': r.check_out ?? '',
      'Total hours': r.worked_hours ?? '',
      Mode: formatAttendanceMode(r.attendance_mode),
      Status: formatAttendanceStatus(r.attendance_status),
      Notes: r.notes ?? '',
    }));
  };

  const dateSelector = (
    <label className={styles.dateSelector}>
      <CalendarIcon size={16} aria-hidden />
      <span>{formatDateDisplay(currentDate)}</span>
      <input
        type="date"
        aria-label="Date"
        className={styles.hiddenDateInput}
        value={currentDate}
        max={getLocalIsoDate()}
        onChange={(e) => {
          if (!e.target.value) return;
          setCurrentDate(e.target.value);
          setPage(1);
        }}
      />
    </label>
  );

  const renderBody = () => {
    if (isLoading) {
      return (
        <tr>
          <td colSpan={7} className={styles.stateCell}>
            <Loader size="sm" />
          </td>
        </tr>
      );
    }
    if (records.length === 0) {
      return (
        <tr>
          <td colSpan={7} className={styles.stateCell}>
            {isFiltered ? (
              <div className={styles.emptyState}>
                <span>No employees match these filters.</span>
                <button type="button" className={styles.linkButton} onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <div className={styles.emptyState}>
                <span>No attendance recorded for {formatDateDisplay(currentDate)}.</span>
                <button type="button" className={styles.linkButton} onClick={openAdd}>
                  Add manual entry
                </button>
              </div>
            )}
          </td>
        </tr>
      );
    }
    return records.map((record) => (
      <tr
        key={record.attendance_id}
        className={styles.clickableRow}
        tabIndex={0}
        onClick={() => openEdit(record)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') openEdit(record);
        }}
      >
        <td>
          <div className={styles.employeeCell}>
            <span className={styles.avatar} aria-hidden>
              {getInitials(record.employee.name)}
            </span>
            <div className={styles.info}>
              <span className={styles.name}>{record.employee.name}</span>
              <span className={styles.role}>
                {[record.employee.emp_code, record.employee.department || 'No department']
                  .filter(Boolean)
                  .join(' • ')}
              </span>
            </div>
          </div>
        </td>
        <td>{record.check_in || '—'}</td>
        <td>{record.check_out || '—'}</td>
        <td>{record.worked_hours || '—'}</td>
        <td>
          <span className={`${styles.statusBadge} ${getStatusClass(record.attendance_status)}`}>
            {formatAttendanceStatus(record.attendance_status)}
          </span>
        </td>
        <td>{record.notes || '—'}</td>
        <td>
          <RowMenu
            label={`Actions for ${record.employee.name}`}
            items={[
              {
                title: 'Edit',
                icon: <Pencil size={14} />,
                action: () => openEdit(record),
              },
              {
                title: 'Delete',
                icon: <Trash2 size={14} />,
                className: styles.dangerItem,
                action: () => setRecordToDelete(record),
              },
            ]}
          />
        </td>
      </tr>
    ));
  };

  return (
    <div className={styles.container}>
      <PageHeader
        title="Daily attendance"
        subtitle="Who's in, who's out, and anything that needs fixing."
        actions={dateSelector}
      />

      {isError ? (
        <ErrorState
          title="Couldn't load attendance"
          description="We couldn't load attendance for this day. Check your connection and try again."
          onRetry={() => refetch()}
        />
      ) : (
        <>
          <div className={styles.statsGrid} role="group" aria-label="Filter by status">
            {STAT_FILTERS.map((stat) => {
              const isActive = statusFilter === stat.status;
              return (
                <button
                  key={stat.status}
                  type="button"
                  aria-pressed={isActive}
                  className={`${styles.statCard} ${isActive ? styles.statCardActive : ''}`}
                  onClick={() => toggleStatus(stat.status)}
                >
                  <span className={styles.statLabel}>{stat.label}</span>
                  <span className={styles.statValue}>{stats[stat.key] ?? 0}</span>
                </button>
              );
            })}
          </div>

          <section className={styles.tableSection}>
            <div className={styles.tableHeader}>
              <div className={styles.titleRow}>
                <h2>
                  {statusFilter
                    ? `${formatAttendanceStatus(statusFilter)} employees`
                    : 'All employees'}
                </h2>
                <Button variant="primary" onClick={openAdd}>
                  <Plus size={18} />
                  Add manual entry
                </Button>
              </div>

              <div className={styles.controlsRow}>
                <div className={styles.searchWrapper}>
                  <Search className={styles.searchIcon} size={18} />
                  <input
                    type="text"
                    placeholder="Search employees..."
                    aria-label="Search employees"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <div className={styles.filterGroup}>
                  {statusFilter && (
                    <button type="button" className={styles.linkButton} onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                  <ExcelExport
                    onExportData={exportRows}
                    filename={`attendance-${currentDate}.xlsx`}
                    sheetName="Attendance"
                    disabled={total === 0}
                  />
                </div>
              </div>
            </div>

            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Total hours</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>{renderBody()}</tbody>
              </table>
            </div>

            {total > 0 && (
              <div className={styles.pagination}>
                <span className={styles.pageInfo}>
                  Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of{' '}
                  {total}
                </span>
                <div className={styles.pageActions}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label="Previous page"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label="Next page"
                    disabled={page * PAGE_SIZE >= total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      <ManualEntryDrawer
        isOpen={isEntryOpen}
        onClose={() => setIsEntryOpen(false)}
        defaultDate={currentDate}
        record={editingRecord}
      />

      <WarningModal
        isOpen={!!recordToDelete}
        onClose={() => setRecordToDelete(null)}
        title="Delete attendance record?"
        description={
          recordToDelete
            ? `This removes ${recordToDelete.employee.name}'s attendance for ${formatDateDisplay(recordToDelete.date)}. You can add it again with a manual entry.`
            : ''
        }
        actionLabel="Delete"
        isActionLoading={isDeleting}
        onAction={() => {
          if (!recordToDelete) return;
          deleteRecord(recordToDelete.attendance_id, {
            onSettled: () => setRecordToDelete(null),
          });
        }}
      />
    </div>
  );
};

export default DailyPreviewPage;
