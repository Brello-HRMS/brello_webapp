import React, { useState, useMemo } from 'react';
import moment from 'moment';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, RotateCcw, Briefcase, Clock, Calendar as CalendarIcon } from 'lucide-react';

import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { Button } from '../../../components/common/Button/Button';
import { WarningModal } from '../../../components/common/WarningModal/WarningModal';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import { submitTimesheetEntries } from '../../../features/project/api/timesheet';
import { useTimesheetDashboard } from '../../../features/project/hooks/useTimesheetDashboard';
import { useTimesheetProjects } from '../../../features/project/hooks/useTimesheetProjects';
import { useTimesheetCalendar } from '../../../features/project/hooks/useTimesheetCalendar';
import { useCreateTimesheet } from '../../../features/project/hooks/useCreateTimesheet';
import { useUpdateTimesheet } from '../../../features/project/hooks/useUpdateTimesheet';
import { useDeleteTimesheet } from '../../../features/project/hooks/useDeleteTimesheet';
import {
  useAdminTimesheetEntries,
  useApproveTimesheet,
  useRejectTimesheet,
} from '../../../features/project/hooks/useAdminTimesheets';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';

import { TimesheetHeader } from './components/TimesheetHeader';
import { ProjectHoursTable } from './components/ProjectHoursTable';
import { TimesheetCalendar } from './components/TimesheetCalendar';
import { TimesheetEntryModal } from './components/TimesheetEntryModal';
import styles from './TimesheetPage.module.scss';

import type { TimesheetEntryData, ProjectData } from './components/ProjectHoursTable';

// Helper palette and generator for project colors
const PALETTE = ['#8300ff', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1'];
const getProjectColor = (projectId: string) => {
  let hash = 0;
  for (let i = 0; i < projectId.length; i++) {
    hash = projectId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PALETTE.length;
  return PALETTE[index];
};

const parseHHMMToHours = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) + (m || 0) / 60;
};

export interface TimesheetPageProps {
  mode?: 'employee' | 'admin';
}

export const TimesheetPage: React.FC<TimesheetPageProps> = ({ mode = 'employee' }) => {
  const [activeTab, setActiveTab] = useState<'my' | 'approvals'>('my');
  const [adminStatusFilter, setAdminStatusFilter] = useState<string>('SUBMITTED');
  const [rejectEntryId, setRejectEntryId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<TimesheetEntryData | null>(null);
  const [preselectedSlot, setPreselectedSlot] = useState<{
    date: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  // Calendar State
  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);

  // API Queries
  const { data: dashboardData, isLoading: isDashboardLoading } = useTimesheetDashboard();
  const { data: projectsData, isLoading: isProjectsLoading } = useTimesheetProjects();

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth() + 1;
  const { data: calendarResponse, isLoading: isCalendarLoading } = useTimesheetCalendar(
    year,
    month,
  );

  // API Mutations
  const queryClient = useQueryClient();
  const { mutate: createTimesheet, isPending: isCreatingTimesheet } = useCreateTimesheet();
  const { mutate: updateTimesheet, isPending: isUpdatingTimesheet } = useUpdateTimesheet();
  const { mutate: deleteTimesheet, isPending: isDeletingTimesheet } = useDeleteTimesheet();
  const { mutate: submitDrafts, isPending: isSubmittingDrafts } = useMutation({
    mutationFn: (ids: string[]) => submitTimesheetEntries({ ids }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
      const count = res?.data?.submitted_count ?? res?.submitted_count;
      showToast(`Submitted ${count ?? 'timesheet'} entries for approval`, 'success');
    },
    onError: (err: unknown) => {
      const msg = (err as { message?: string })?.message || 'Failed to submit timesheet entries';
      showToast(msg, 'error');
    },
  });
  const { hasCreateAccess, hasEditAccess, hasDeleteAccess, hasApproveAccess } = useModuleAccess([
    ModuleCode.PROJECT_TIMESHEET,
    ModuleCode.EMP_TIMESHEET,
  ]);
  const canReviewTeam = mode === 'admin' || Boolean(hasApproveAccess);

  const { data: adminEntriesResponse, isLoading: isAdminLoading } = useAdminTimesheetEntries(
    {
      status: adminStatusFilter === 'ALL' ? undefined : adminStatusFilter,
      project_id: projectFilter || undefined,
      from_date: startDateFilter || undefined,
      to_date: endDateFilter || undefined,
      limit: 50,
    },
    canReviewTeam && activeTab === 'approvals',
  );
  const { mutate: approveEntry, isPending: isApproving } = useApproveTimesheet();
  const { mutate: rejectEntry, isPending: isRejecting } = useRejectTimesheet();

  // Map Projects
  const projects = useMemo<ProjectData[]>(() => {
    return (projectsData?.data || []).map((p) => ({
      id: p.project_id,
      name: p.project_name,
      color: getProjectColor(p.project_id),
    }));
  }, [projectsData]);

  // Map Calendar Entries to flat array
  const entries = useMemo<TimesheetEntryData[]>(() => {
    if (!calendarResponse?.data?.calendar) return [];
    return calendarResponse.data.calendar.flatMap((day) =>
      day.entries.map((entry) => ({
        id: entry.id,
        projectId: entry.project_id,
        projectName: entry.project_name,
        date: moment(day.date).format('YYYY-MM-DD'),
        startTime: entry.start_time,
        endTime: entry.end_time,
        hours: parseHHMMToHours(entry.worked_hours),
        description: entry.task_description,
        notes: entry.note || '',
        status: entry.submission_status,
      })),
    );
  }, [calendarResponse]);

  // Dynamically Filter Entries
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      // 1. Search filter (matching description or project name)
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchDesc = entry.description.toLowerCase().includes(query);
        const matchProj = entry.projectName.toLowerCase().includes(query);
        if (!matchDesc && !matchProj) return false;
      }

      // 2. Project filter
      if (projectFilter && entry.projectId !== projectFilter) {
        return false;
      }

      // 3. Date Range Filter
      if (startDateFilter && entry.date < startDateFilter) {
        return false;
      }
      if (endDateFilter && entry.date > endDateFilter) {
        return false;
      }

      return true;
    });
  }, [entries, searchQuery, projectFilter, startDateFilter, endDateFilter]);

  const draftIds = useMemo(
    () =>
      filteredEntries
        .filter((e) => e.status === 'DRAFT' || e.status === 'REJECTED')
        .map((e) => e.id),
    [filteredEntries],
  );

  const handleAddClick = () => {
    if (!hasCreateAccess) return;
    setSelectedEntry(null);
    setPreselectedSlot(null);
    setIsModalOpen(true);
  };

  const handleEventClick = (entry: TimesheetEntryData) => {
    const isLocked =
      entry.status === 'SUBMITTED' ||
      entry.status === 'PENDING_APPROVAL' ||
      entry.status === 'APPROVED';
    if (!hasEditAccess && !isLocked) return;
    setSelectedEntry(entry);
    setPreselectedSlot(null);
    setIsModalOpen(true);
  };

  const handleSelectSlot = ({ start, end }: { start: Date; end: Date }) => {
    if (!hasCreateAccess) return;
    const rawStart = moment(start).format('HH:mm');
    const rawEnd = moment(end).format('HH:mm');
    const isMonthAllDay = rawStart === rawEnd || rawEnd <= rawStart;
    setSelectedEntry(null);
    setPreselectedSlot({
      date: moment(start).format('YYYY-MM-DD'),
      startTime: isMonthAllDay ? '09:00' : rawStart,
      endTime: isMonthAllDay ? '17:00' : rawEnd,
    });
    setIsModalOpen(true);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setProjectFilter('');
    setStartDateFilter('');
    setEndDateFilter('');
    showToast('Filters cleared', 'success');
  };

  const handleSaveEntry = (
    formData: Omit<TimesheetEntryData, 'id' | 'projectName' | 'hours' | 'status'> & {
      id?: string;
      notes?: string;
    },
  ) => {
    const payload = {
      project_id: formData.projectId,
      entry_date: formData.date,
      start_time: formData.startTime,
      end_time: formData.endTime,
      task_description: formData.description,
      note: formData.notes ?? '',
    };

    if (formData.id) {
      updateTimesheet(
        { id: formData.id, data: payload },
        {
          onSuccess: () => {
            setIsModalOpen(false);
          },
        },
      );
    } else {
      createTimesheet(payload, {
        onSuccess: () => {
          setIsModalOpen(false);
        },
      });
    }
  };

  const handleDeleteClick = (id: string) => {
    if (!hasDeleteAccess) return;
    setEntryToDelete(id);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    if (entryToDelete) {
      deleteTimesheet(entryToDelete, {
        onSuccess: () => {
          setShowDeleteModal(false);
          setEntryToDelete(null);
          setIsModalOpen(false);
        },
      });
    }
  };

  if (isDashboardLoading || isProjectsLoading || isCalendarLoading) {
    return (
      <div
        className={styles.timesheetContainer}
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100%',
          minHeight: '25rem',
        }}
      >
        <span>Loading timesheets...</span>
      </div>
    );
  }

  return (
    <div className={styles.timesheetContainer}>
      <TimesheetHeader
        entries={entries}
        projects={projects}
        selectedProjectId={projectFilter || undefined}
        startDate={startDateFilter || undefined}
        endDate={endDateFilter || undefined}
        onAddClick={hasCreateAccess ? handleAddClick : undefined}
        onSubmitDrafts={
          hasCreateAccess && draftIds.length > 0 ? () => submitDrafts(draftIds) : undefined
        }
        draftCount={draftIds.length}
        isSubmitting={isSubmittingDrafts}
      />

      {/* Tab bar for Admin / Managers */}
      {canReviewTeam && (
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            borderBottom: '1px solid #e5e7eb',
            paddingBottom: '0.5rem',
            marginBottom: '1rem',
          }}
        >
          <Button
            variant={activeTab === 'my' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('my')}
          >
            My Timesheet
          </Button>
          <Button
            variant={activeTab === 'approvals' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('approvals')}
          >
            Team Approvals
          </Button>
        </div>
      )}

      {/* Filter panel */}
      <div className={styles.filterBarContainer}>
        {/* Search */}
        <div className={styles.searchField}>
          <Input
            placeholder="Search description or projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search size={18} />}
          />
        </div>

        {/* Project Filter */}
        <div className={styles.filterField}>
          <Select
            label="Project Filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[
              { value: '', label: 'All Projects' },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        {/* Date Range Start */}
        <div className={styles.dateField}>
          <DatePicker
            label="From Date"
            value={startDateFilter}
            onChange={(date) => {
              if (endDateFilter && date && date > endDateFilter) {
                showToast('"From Date" must be on or before "To Date"', 'error');
                return;
              }
              setStartDateFilter(date);
            }}
          />
        </div>

        {/* Date Range End */}
        <div className={styles.dateField}>
          <DatePicker
            label="To Date"
            value={endDateFilter}
            onChange={(date) => {
              if (startDateFilter && date && date < startDateFilter) {
                showToast('"To Date" must be on or after "From Date"', 'error');
                return;
              }
              setEndDateFilter(date);
            }}
          />
        </div>

        {/* Reset Filter Button */}
        {(searchQuery || projectFilter || startDateFilter || endDateFilter) && (
          <Button variant="outline" className={styles.resetBtn} onClick={handleResetFilters}>
            <RotateCcw size={16} />
            <span>Reset</span>
          </Button>
        )}
      </div>

      {activeTab === 'approvals' && canReviewTeam ? (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '0.75rem',
            padding: '1.25rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600 }}>Team Timesheet Entries</h3>
            <div style={{ minWidth: '11.25rem' }}>
              <Select
                label="Status"
                value={adminStatusFilter}
                onChange={(e) => setAdminStatusFilter(e.target.value)}
                options={[
                  { value: 'SUBMITTED', label: 'Submitted' },
                  { value: 'PENDING_APPROVAL', label: 'Pending Approval' },
                  { value: 'APPROVED', label: 'Approved' },
                  { value: 'REJECTED', label: 'Rejected' },
                  { value: 'ALL', label: 'All Statuses' },
                ]}
              />
            </div>
          </div>

          {isAdminLoading ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#6b7280' }}>
              Loading team timesheet entries...
            </div>
          ) : (
            (() => {
              const rawItems = adminEntriesResponse?.data?.items ?? [];
              const q = searchQuery.trim().toLowerCase();
              const visibleItems = q
                ? rawItems.filter(
                    (item) =>
                      item.employee_name.toLowerCase().includes(q) ||
                      item.project_name.toLowerCase().includes(q) ||
                      item.task_description.toLowerCase().includes(q),
                  )
                : rawItems;

              if (visibleItems.length === 0) {
                return (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#6b7280' }}>
                    No timesheet entries found for this filter.
                  </div>
                );
              }

              return (
                <div style={{ overflowX: 'auto' }}>
                  <table
                    style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom: '1px solid #e5e7eb',
                          textAlign: 'left',
                          color: '#6b7280',
                        }}
                      >
                        <th style={{ padding: '0.625rem 0.5rem' }}>Employee</th>
                        <th style={{ padding: '0.625rem 0.5rem' }}>Project</th>
                        <th style={{ padding: '0.625rem 0.5rem' }}>Date</th>
                        <th style={{ padding: '0.625rem 0.5rem' }}>Hours</th>
                        <th style={{ padding: '0.625rem 0.5rem' }}>Task</th>
                        <th style={{ padding: '0.625rem 0.5rem' }}>Status</th>
                        <th style={{ padding: '0.625rem 0.5rem', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleItems.map((item) => {
                        const isReviewable =
                          item.submission_status === 'SUBMITTED' ||
                          item.submission_status === 'PENDING_APPROVAL';
                        return (
                          <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 500 }}>
                              {item.employee_name}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem' }}>{item.project_name}</td>
                            <td style={{ padding: '0.75rem 0.5rem' }}>
                              {moment(item.entry_date).format('YYYY-MM-DD')}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem' }}>{item.worked_hours}</td>
                            <td style={{ padding: '0.75rem 0.5rem', maxWidth: '17.5rem' }}>
                              {item.task_description}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem' }}>{item.submission_status}</td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>
                              {isReviewable ? (
                                <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={isApproving || isRejecting}
                                    onClick={() => approveEntry(item.id)}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isApproving || isRejecting}
                                    onClick={() => {
                                      setRejectEntryId(item.id);
                                      setRejectReason('');
                                    }}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              ) : (
                                <span style={{ color: '#9ca3af' }}>—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()
          )}
        </div>
      ) : (
        <>
          {/* Summary Row - Horizontal Layout (Metrics left, breakdown right) */}
          <div className={styles.summaryRow}>
            <div className={styles.metricsCol}>
              {/* Total Projects Card */}
              <div className={styles.metricCard}>
                <div className={styles.metricHeader}>
                  <div className={`${styles.iconContainer} ${styles.purpleIcon}`}>
                    <Briefcase size={20} />
                  </div>
                  <span className={styles.metricLabel}>Projects Assigned</span>
                </div>
                <div className={styles.metricValue}>{dashboardData?.data?.project_count ?? 0}</div>
                <span className={styles.metricSubtext}>Across all clients</span>
              </div>

              {/* Hours Week Card */}
              <div className={styles.metricCard}>
                <div className={styles.metricHeader}>
                  <div className={`${styles.iconContainer} ${styles.blueIcon}`}>
                    <CalendarIcon size={20} />
                  </div>
                  <span className={styles.metricLabel}>Hours This Week</span>
                </div>
                <div className={styles.metricValue}>
                  {dashboardData?.data?.hours_this_week !== undefined
                    ? (() => {
                        const val = parseHHMMToHours(dashboardData.data.hours_this_week);
                        return val % 1 === 0 ? `${val}h` : `${val.toFixed(1)}h`;
                      })()
                    : '0h'}
                </div>
                <span className={styles.metricSubtext}>Mon - Sun current week</span>
              </div>

              {/* Hours Month Card */}
              <div className={styles.metricCard}>
                <div className={styles.metricHeader}>
                  <div className={`${styles.iconContainer} ${styles.greenIcon}`}>
                    <Clock size={20} />
                  </div>
                  <span className={styles.metricLabel}>Hours This Month</span>
                </div>
                <div className={styles.metricValue}>
                  {dashboardData?.data?.hours_this_month !== undefined
                    ? (() => {
                        const val = parseHHMMToHours(dashboardData.data.hours_this_month);
                        return val % 1 === 0 ? `${val}h` : `${val.toFixed(1)}h`;
                      })()
                    : '0h'}
                </div>
                <span className={styles.metricSubtext}>Current calendar month</span>
              </div>
            </div>

            {/* Project Breakdown Table Column */}
            <div className={styles.breakdownCol}>
              <ProjectHoursTable projects={projects} entries={filteredEntries} />
            </div>
          </div>

          {/* Main Calendar View - Takes Full Available Width */}
          <TimesheetCalendar
            entries={filteredEntries}
            projects={projects}
            currentDate={calendarDate}
            onNavigate={setCalendarDate}
            view={calendarView}
            onViewChange={setCalendarView}
            onSelectEvent={handleEventClick}
            onSelectSlot={handleSelectSlot}
          />
        </>
      )}

      {/* Reject Timesheet Reason Modal */}
      <WarningModal
        isOpen={!!rejectEntryId}
        onClose={() => {
          setRejectEntryId(null);
          setRejectReason('');
        }}
        title="Reject Timesheet Entry?"
        description={
          <div>
            <p style={{ marginBottom: '0.75rem' }}>
              Optionally provide a reason so the employee can correct and resubmit.
            </p>
            <Input
              placeholder="Rejection reason (optional)..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
        }
        actionLabel="Reject"
        actionVariant="danger"
        isActionLoading={isRejecting}
        onAction={() => {
          if (!rejectEntryId) return;
          rejectEntry(
            { id: rejectEntryId, reason: rejectReason.trim() || undefined },
            {
              onSuccess: () => {
                setRejectEntryId(null);
                setRejectReason('');
              },
            },
          );
        }}
      />

      {/* Add / Edit Entry Modal */}
      <TimesheetEntryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveEntry}
        onDelete={handleDeleteClick}
        entry={selectedEntry}
        projects={projects}
        preselectedSlot={preselectedSlot}
        isSaving={isCreatingTimesheet || isUpdatingTimesheet}
        isDeleting={isDeletingTimesheet}
      />

      {/* Delete Confirmation Modal */}
      <WarningModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Timesheet Entry?"
        description="Are you sure you want to delete this timesheet entry? This action cannot be undone."
        actionLabel="Delete"
        isActionLoading={isDeletingTimesheet}
        onAction={handleConfirmDelete}
      />
    </div>
  );
};

export default TimesheetPage;
