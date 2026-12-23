import React, { useState } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock, LogIn, LogOut, RefreshCw } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { Dialog } from '../../components/common/Dialog/Dialog';
import {
  getMyAttendanceHistory,
  getMyCorrectionRequests,
  getMyTeamToday,
  getMyWeekSummary,
  submitCorrectionRequest,
  type AttendanceCorrectionItem,
  type AttendanceHistoryItem,
} from '../../api/attendance';
import { useAttendance } from '../../features/dashboard/hooks/useAttendance';
import { LazyLateClockInModal } from '../../features/dashboard/components/ClockInCard/LazyLateClockInModal';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { correctionRequestSchema } from '../../features/attendance/validation/attendanceSchemas';
import { LiveTimer } from '../../features/dashboard/components/LiveTimer/LiveTimer';
import {
  formatAttendanceMode,
  formatAttendanceStatus,
} from '../../features/attendance/utils/attendanceFormat';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';

import styles from './MyAttendancePage.module.scss';

type CorrectionRequestFormData = z.infer<typeof correctionRequestSchema>;

type AttendanceTab = 'history' | 'team';

const CORRECTION_LABELS: Record<AttendanceCorrectionItem['approval_status'], string> = {
  PENDING: 'Fix requested',
  APPROVED: 'Fix approved',
  REJECTED: 'Fix rejected',
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getErrMsg(err: unknown, fallback: string): string {
  return (err as { message?: string })?.message || fallback;
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MyAttendancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const now = new Date();
  const [activeTab, setActiveTab] = useState<AttendanceTab>('history');
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState<AttendanceHistoryItem | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors: correctionErrors },
  } = useForm<CorrectionRequestFormData>({
    resolver: zodResolver(correctionRequestSchema),
    defaultValues: { requestedCheckOut: '', correctionReason: '' },
  });

  const {
    isClockedIn,
    isDayCompleted,
    requiresGps,
    retryLocation,
    timer,
    actionLoading,
    error: clockError,
    locationStatus,
    checkIn,
    checkOut,
    shiftDisplay,
    checkInTime,
    attendanceStatus,
    isPreCheckModalOpen,
    setIsPreCheckModalOpen,
    preCheckData,
    confirmCheckIn,
  } = useAttendance();

  const { data: weekSummary } = useQuery({
    queryKey: ['attendance', 'me', 'week'],
    queryFn: () => getMyWeekSummary(),
  });

  const {
    data: historyData,
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['attendance', 'me', 'history', { month, year, statusFilter, page }],
    queryFn: () =>
      getMyAttendanceHistory({
        month,
        year,
        page,
        limit: 15,
        attendance_status: statusFilter || undefined,
      }),
  });

  const { data: correctionsData } = useQuery({
    queryKey: ['attendance', 'me', 'corrections'],
    queryFn: () => getMyCorrectionRequests({ page: 1, limit: 100 }),
  });

  const { data: teamToday } = useQuery({
    queryKey: ['attendance', 'me', 'team', 'today'],
    queryFn: () => getMyTeamToday(),
  });

  const submitCorrectionMutation = useMutation({
    mutationFn: submitCorrectionRequest,
    onSuccess: () => {
      showToast('Sent for approval', 'success');
      setCorrectionTarget(null);
      reset({ requestedCheckOut: '', correctionReason: '' });
      queryClient.invalidateQueries({ queryKey: ['attendance', 'me', 'corrections'] });
      queryClient.invalidateQueries({ queryKey: ['attendance', 'me', 'history'] });
    },
    onError: (err) => {
      showToast(getErrMsg(err, 'Failed to submit correction request'), 'error');
    },
  });

  const openCorrectionModal = (item: AttendanceHistoryItem) => {
    setCorrectionTarget(item);
    reset({
      requestedCheckOut: toDatetimeLocal(item.auto_checkout_at),
      correctionReason: '',
    });
  };

  const handleCorrectionSubmit = handleSubmit(
    (data) => {
      if (!correctionTarget?.auto_checkout_session_id) return;
      submitCorrectionMutation.mutate({
        attendance_session_id: correctionTarget.auto_checkout_session_id,
        requested_check_out_at: new Date(data.requestedCheckOut).toISOString(),
        employee_reason: data.correctionReason,
      });
    },
    (errs: FieldErrors<CorrectionRequestFormData>) => {
      const msg =
        errs.requestedCheckOut?.message ||
        errs.correctionReason?.message ||
        'Please check correction details';
      showToast(msg, 'error');
    },
  );

  const totalPages = Math.max(1, Math.ceil((historyData?.pagination?.total ?? 0) / 15));

  // Latest correction per attendance day, shown as a chip on that row
  const correctionByRecord = new Map<string, AttendanceCorrectionItem>();
  for (const req of correctionsData?.data ?? []) {
    const existing = correctionByRecord.get(req.attendance_record_id);
    if (!existing || existing.created_at < req.created_at) {
      correctionByRecord.set(req.attendance_record_id, req);
    }
  }

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const stepMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setMonth(d.getMonth() + 1);
    setYear(d.getFullYear());
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="My attendance"
        subtitle="Check in and out, and see your attendance history."
      />

      <div className={styles.summaryRow}>
        <div className={`${styles.card} ${styles.clockCard}`}>
          <div>
            <div className={styles.cardHeaderRow}>
              <span className={styles.metaText}>
                {shiftDisplay ? `Shift: ${shiftDisplay}` : 'Today'}
              </span>
              {attendanceStatus && (
                <span className={styles.statusPill}>
                  {formatAttendanceStatus(attendanceStatus)}
                </span>
              )}
            </div>
            <div className={styles.timerValue}>
              <Clock size={22} />
              <LiveTimer timer={timer} />
            </div>
            {checkInTime && (
              <p className={`${styles.metaText} ${styles.checkedInText}`}>
                Checked in at {checkInTime}
              </p>
            )}
            {requiresGps && locationStatus === 'denied' && (
              <p className={`${styles.metaText} ${styles.errorText}`}>
                Location access is required by your attendance rule.
              </p>
            )}
            {clockError && <p className={`${styles.metaText} ${styles.errorText}`}>{clockError}</p>}
          </div>

          <div className={styles.actionRow}>
            {!isClockedIn && !isDayCompleted && (
              <Button variant="primary" disabled={actionLoading} onClick={checkIn}>
                <LogIn size={16} />
                <span>{actionLoading ? 'Checking in...' : 'Check in'}</span>
              </Button>
            )}
            {isClockedIn && (
              <Button variant="primary" disabled={actionLoading} onClick={checkOut}>
                <LogOut size={16} />
                <span>{actionLoading ? 'Checking out...' : 'Check out'}</span>
              </Button>
            )}
            {requiresGps && locationStatus === 'denied' && (
              <Button variant="outline" onClick={retryLocation}>
                <RefreshCw size={15} />
                <span>Retry location</span>
              </Button>
            )}
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeaderRow}>
            <h3 className={styles.cardTitle}>This week</h3>
            {weekSummary && (
              <span className={styles.metaText}>
                {weekSummary.present_count} / {weekSummary.workday_count} workdays present
              </span>
            )}
          </div>
          <div className={styles.weekGrid}>
            {(weekSummary?.days ?? []).map((day) => (
              <div
                key={day.date}
                className={`${styles.dayCell} ${day.is_today ? styles.dayToday : ''}`}
              >
                <strong>{day.day_label}</strong>
                <span>{day.date.slice(5)}</span>
                <span>{formatAttendanceStatus(day.status)}</span>
                {day.worked_hours && <strong>{day.worked_hours}</strong>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'history' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('history')}
        >
          History
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'team' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('team')}
        >
          Team today
        </button>
      </div>

      {activeTab === 'history' && (
        <div className={styles.card}>
          <div className={styles.filtersRow}>
            <div className={styles.monthStepper}>
              <button
                type="button"
                className={styles.stepperBtn}
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span className={styles.monthLabel} aria-live="polite">
                {MONTHS[month - 1]} {year}
              </span>
              <button
                type="button"
                className={styles.stepperBtn}
                aria-label="Next month"
                disabled={isCurrentMonth}
                onClick={() => stepMonth(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half day</option>
              <option value="ABSENT">Absent</option>
              <option value="MISSED_CHECKOUT">Missed checkout</option>
              <option value="ON_LEAVE">On leave</option>
            </select>
          </div>

          {isHistoryLoading ? (
            <p className={styles.metaText}>Loading attendance history...</p>
          ) : isHistoryError ? (
            <ErrorState title="Couldn't load your attendance" onRetry={() => refetchHistory()} />
          ) : (historyData?.items ?? []).length === 0 ? (
            statusFilter ? (
              <div className={styles.emptyRow}>
                <p className={styles.metaText}>
                  No {formatAttendanceStatus(statusFilter).toLowerCase()} days in{' '}
                  {MONTHS[month - 1]} {year}.
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatusFilter('');
                    setPage(1);
                  }}
                >
                  Show all days
                </Button>
              </div>
            ) : (
              <p className={styles.metaText}>
                No attendance recorded in {MONTHS[month - 1]} {year}.
              </p>
            )
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Check-in</th>
                      <th>Check-out</th>
                      <th>Worked</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Location</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {historyData?.items.map((row) => {
                      const correction = correctionByRecord.get(row.attendance_id);
                      const canFix =
                        !!row.auto_checkout_session_id && correction?.approval_status !== 'PENDING';
                      return (
                        <tr key={row.attendance_id}>
                          <td>{row.date}</td>
                          <td>{row.check_in || '—'}</td>
                          <td>{row.check_out || '—'}</td>
                          <td>{row.worked_hours || '0:00'}</td>
                          <td>{formatAttendanceMode(row.attendance_mode)}</td>
                          <td>
                            <div className={styles.statusCell}>
                              <span className={styles.statusPill}>
                                {formatAttendanceStatus(row.attendance_status)}
                              </span>
                              {correction && (
                                <span
                                  className={`${styles.correctionChip} ${
                                    styles[`correction${correction.approval_status}`] ?? ''
                                  }`}
                                  title={
                                    correction.reviewer_notes
                                      ? `Reviewer: ${correction.reviewer_notes}`
                                      : `Requested check-out ${new Date(
                                          correction.requested_check_out_at,
                                        ).toLocaleString()}`
                                  }
                                >
                                  {CORRECTION_LABELS[correction.approval_status]}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>{row.check_in_location || row.office_name || '—'}</td>
                          <td>
                            {canFix && (
                              <Button variant="outline" onClick={() => openCorrectionModal(row)}>
                                Fix this day
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className={styles.pagination}>
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className={styles.buttonRow}>
                  <Button
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'team' && (
        <div className={styles.teamGrid}>
          <div className={styles.card}>
            <h3 className={styles.teamTitle}>
              Checked in today ({teamToday?.loggedIn.length ?? 0})
            </h3>
            <div className={styles.teamList}>
              {(teamToday?.loggedIn ?? []).map((member) => (
                <div key={member.id} className={styles.teamItem}>
                  <div>
                    <strong>{member.name}</strong>
                    <div className={styles.metaText}>
                      {member.designation || member.department || 'Team member'}
                    </div>
                  </div>
                  <span className={styles.statusPill}>
                    {member.time || formatAttendanceStatus(member.status)}
                  </span>
                </div>
              ))}
              {(teamToday?.loggedIn ?? []).length === 0 && (
                <p className={styles.metaText}>No teammates checked in yet.</p>
              )}
            </div>
          </div>

          <div className={styles.card}>
            <h3 className={styles.teamTitle}>
              Not checked in ({teamToday?.notLoggedIn.length ?? 0})
            </h3>
            <div className={styles.teamList}>
              {(teamToday?.notLoggedIn ?? []).map((member) => (
                <div key={member.id} className={styles.teamItem}>
                  <div>
                    <strong>{member.name}</strong>
                    <div className={styles.metaText}>
                      {member.designation || member.department || 'Team member'}
                    </div>
                  </div>
                  <span className={styles.statusPill}>{formatAttendanceStatus(member.status)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {preCheckData && (
        <LazyLateClockInModal
          isOpen={isPreCheckModalOpen}
          onClose={() => setIsPreCheckModalOpen(false)}
          onSubmit={confirmCheckIn}
          preCheckData={preCheckData}
          isLoading={actionLoading}
        />
      )}

      <Dialog
        open={!!correctionTarget}
        title="Fix this day"
        onClose={() => setCorrectionTarget(null)}
      >
        <form className={styles.modalForm} onSubmit={handleCorrectionSubmit}>
          <p className={styles.metaText}>
            You were checked out automatically on <strong>{correctionTarget?.date}</strong>. Set
            when you actually left and add a reason.
          </p>
          <div className={styles.field}>
            <label htmlFor="requested-checkout">Actual check-out time</label>
            <input
              id="requested-checkout"
              type="datetime-local"
              {...register('requestedCheckOut')}
              required
            />
            {correctionErrors.requestedCheckOut?.message && (
              <span className={styles.errorText}>{correctionErrors.requestedCheckOut.message}</span>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor="correction-reason">Reason</label>
            <textarea
              id="correction-reason"
              rows={3}
              placeholder="Explain why you missed checking out..."
              {...register('correctionReason')}
              required
            />
            {correctionErrors.correctionReason?.message && (
              <span className={styles.errorText}>{correctionErrors.correctionReason.message}</span>
            )}
          </div>
          <div className={styles.modalActions}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCorrectionTarget(null)}
              disabled={submitCorrectionMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitCorrectionMutation.isPending}>
              {submitCorrectionMutation.isPending ? 'Sending...' : 'Send for approval'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default MyAttendancePage;
