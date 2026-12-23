import React, { useState, useMemo } from 'react';
import moment from 'moment';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  RotateCcw,
  Briefcase,
  Clock,
  Calendar as CalendarIcon,
  SlidersHorizontal,
} from 'lucide-react';

import { Input } from '../../../components/ui/Input/Input';
import { Select } from '../../../components/ui/Select/Select';
import { DatePicker } from '../../../components/ui/DatePicker/DatePicker';
import { Button } from '../../../components/common/Button/Button';
import { WarningModal } from '../../../components/common/WarningModal/WarningModal';
import { Loader } from '../../../components/common/Loader/Loader';
import { showToast } from '../../../features/ToastFeature/ShowToast';
import { createTimesheet, submitTimesheetEntries } from '../../../features/project/api/timesheet';
import { useTimesheetDashboard } from '../../../features/project/hooks/useTimesheetDashboard';
import { useTimesheetProjects } from '../../../features/project/hooks/useTimesheetProjects';
import { useTimesheetCalendar } from '../../../features/project/hooks/useTimesheetCalendar';
import { useCreateTimesheet } from '../../../features/project/hooks/useCreateTimesheet';
import { useUpdateTimesheet } from '../../../features/project/hooks/useUpdateTimesheet';
import { useDeleteTimesheet } from '../../../features/project/hooks/useDeleteTimesheet';
import { isLockedTimesheetStatus } from '../../../features/project/utils/timesheetStatus';
import { useModuleAccess } from '../../../hooks/useModuleAccess';
import { ModuleCode } from '../../../enum/modules';

import { TimesheetHeader } from './components/TimesheetHeader';
import { ProjectHoursTable } from './components/ProjectHoursTable';
import { TimesheetCalendar } from './components/TimesheetCalendar';
import {
  TimesheetEntryModal,
  type TimesheetEntryFormResult,
} from './components/TimesheetEntryModal';
import { TeamApprovals } from './components/TeamApprovals';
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
  // Admins mostly come here to review the team, so that tab opens first.
  const [activeTab, setActiveTab] = useState<'my' | 'approvals'>(
    mode === 'admin' ? 'approvals' : 'my',
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);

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
  const { mutate: createTimesheetEntry, isPending: isCreatingTimesheet } = useCreateTimesheet();
  const [isSubmittingEntry, setIsSubmittingEntry] = useState(false);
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
        // '' marks an hours-only entry
        startTime: entry.start_time ?? '',
        endTime: entry.end_time ?? '',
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
    const isLocked = isLockedTimesheetStatus(entry.status);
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
    setShowMoreFilters(false);
  };

  const invalidateTimesheets = () => {
    void queryClient.invalidateQueries({ queryKey: ['timesheet-calendar'] });
    void queryClient.invalidateQueries({ queryKey: ['timesheet-dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['timesheet-admin'] });
  };

  const handleSaveEntry = async (formData: TimesheetEntryFormResult) => {
    // Either start/end times or just hours; the server stores hours as a duration
    const span =
      formData.startTime && formData.endTime
        ? { start_time: formData.startTime, end_time: formData.endTime }
        : { hours: formData.hours };
    const payload = {
      project_id: formData.projectId,
      entry_date: formData.date,
      ...span,
      task_description: formData.description,
      note: formData.notes ?? '',
    };

    if (formData.id) {
      const entryId = formData.id;
      updateTimesheet(
        { id: entryId, data: payload },
        {
          onSuccess: () => {
            setIsModalOpen(false);
            if (formData.submitNow) submitDrafts([entryId]);
          },
        },
      );
      return;
    }

    if (!formData.submitNow) {
      createTimesheetEntry(payload, { onSuccess: () => setIsModalOpen(false) });
      return;
    }

    // Log and submit for approval in one step.
    setIsSubmittingEntry(true);
    try {
      const created = await createTimesheet(payload);
      const newId = created?.data?.timesheet_id;
      if (newId) await submitTimesheetEntries({ ids: [newId] });
      showToast(newId ? 'Time logged and sent for approval' : 'Time logged', 'success');
      setIsModalOpen(false);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Could not log time';
      showToast(msg, 'error');
    } finally {
      setIsSubmittingEntry(false);
      invalidateTimesheets();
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
      <div className={`${styles.timesheetContainer} ${styles.pageLoading}`}>
        <Loader size="md" />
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
        <div className={styles.tabBar}>
          <Button
            variant={activeTab === 'my' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('my')}
          >
            My timesheet
          </Button>
          <Button
            variant={activeTab === 'approvals' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('approvals')}
          >
            Team approvals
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
            label="Project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[
              { value: '', label: 'All projects' },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        {/* Dates duplicate the calendar, so they sit behind "More filters". */}
        {showMoreFilters || startDateFilter || endDateFilter ? (
          <>
            <div className={styles.dateField}>
              <DatePicker
                label="From"
                value={startDateFilter}
                onChange={(date) => {
                  if (endDateFilter && date && date > endDateFilter) {
                    showToast('"From" must be on or before "To"', 'error');
                    return;
                  }
                  setStartDateFilter(date);
                }}
              />
            </div>
            <div className={styles.dateField}>
              <DatePicker
                label="To"
                value={endDateFilter}
                onChange={(date) => {
                  if (startDateFilter && date && date < startDateFilter) {
                    showToast('"To" must be on or after "From"', 'error');
                    return;
                  }
                  setEndDateFilter(date);
                }}
              />
            </div>
          </>
        ) : (
          <Button
            variant="outline"
            className={styles.moreFiltersBtn}
            onClick={() => setShowMoreFilters(true)}
          >
            <SlidersHorizontal size={16} />
            <span>More filters</span>
          </Button>
        )}

        {/* Reset Filter Button */}
        {(searchQuery || projectFilter || startDateFilter || endDateFilter) && (
          <Button variant="outline" className={styles.resetBtn} onClick={handleResetFilters}>
            <RotateCcw size={16} />
            <span>Clear filters</span>
          </Button>
        )}
      </div>

      {activeTab === 'approvals' && canReviewTeam ? (
        <TeamApprovals
          searchQuery={searchQuery}
          projectId={projectFilter || undefined}
          fromDate={startDateFilter || undefined}
          toDate={endDateFilter || undefined}
        />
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
                  <span className={styles.metricLabel}>Projects assigned</span>
                </div>
                <div className={styles.metricValue}>{dashboardData?.data?.project_count ?? 0}</div>
                <span className={styles.metricSubtext}>Client projects you can log time on</span>
              </div>

              {/* Hours Week Card */}
              <div className={styles.metricCard}>
                <div className={styles.metricHeader}>
                  <div className={`${styles.iconContainer} ${styles.blueIcon}`}>
                    <CalendarIcon size={20} />
                  </div>
                  <span className={styles.metricLabel}>Hours this week</span>
                </div>
                <div className={styles.metricValue}>
                  {dashboardData?.data?.hours_this_week !== undefined
                    ? (() => {
                        const val = parseHHMMToHours(dashboardData.data.hours_this_week);
                        return val % 1 === 0 ? `${val}h` : `${val.toFixed(1)}h`;
                      })()
                    : '0h'}
                </div>
                <span className={styles.metricSubtext}>Mon – Sun</span>
              </div>

              {/* Hours Month Card */}
              <div className={styles.metricCard}>
                <div className={styles.metricHeader}>
                  <div className={`${styles.iconContainer} ${styles.greenIcon}`}>
                    <Clock size={20} />
                  </div>
                  <span className={styles.metricLabel}>Hours this month</span>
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

      {/* Add / Edit Entry Modal */}
      <TimesheetEntryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveEntry}
        onDelete={handleDeleteClick}
        entry={selectedEntry}
        projects={projects}
        entries={entries}
        preselectedSlot={preselectedSlot}
        isSaving={isCreatingTimesheet || isUpdatingTimesheet || isSubmittingEntry}
        isDeleting={isDeletingTimesheet}
      />

      {/* Delete Confirmation Modal */}
      <WarningModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete time entry?"
        description="This time entry will be deleted. This can't be undone."
        actionLabel="Delete"
        isActionLoading={isDeletingTimesheet}
        onAction={handleConfirmDelete}
      />
    </div>
  );
};

export default TimesheetPage;
