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
import { submitDayCorrection } from '../../features/attendance/api/attendanceApi';
import {
  buildCorrectionRequest,
  canFixDay,
  CORRECTION_TYPE_LABELS,
  dayTimes,
  type CorrectionRequestBody,
  type FixableDay,
} from '../../features/attendance/utils/dayCorrection';
import { useAttendance } from '../../features/dashboard/hooks/useAttendance';
import { LazyLateClockInModal } from '../../features/dashboard/components/ClockInCard/LazyLateClockInModal';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { dayCorrectionSchema } from '../../features/attendance/validation/attendanceSchemas';
import { LiveTimer } from '../../features/dashboard/components/LiveTimer/LiveTimer';
import {
  formatAttendanceMode,
  formatAttendanceStatus,
} from '../../features/attendance/utils/attendanceFormat';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';

import styles from './MyAttendancePage.module.scss';

type CorrectionRequestFormData = z.infer<typeof dayCorrectionSchema>;

/** History row with the fields newer servers add for "Fix this day". */
type HistoryRow = AttendanceHistoryItem & FixableDay;

/** Correction row with the fields day fixes add (absent days may have no record). */
type CorrectionRow = Omit<AttendanceCorrectionItem, 'requested_check_out_at'> & {
  correction_type?: keyof typeof CORRECTION_TYPE_LABELS;
  attendance_date?: string | null;
  attendance_record_id?: string | null;
  requested_check_in_at?: string | null;
  requested_check_out_at?: string | null;
};

const EMPTY_FORM: CorrectionRequestFormData = { checkIn: '', checkOut: '', correctionReason: '' };

const describeCorrection = (c: CorrectionRow): string => {
  if (c.reviewer_notes) return `Reviewer: ${c.reviewer_notes}`;
  const fmt = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null;
  const parts = [
    c.correction_type ? CORRECTION_TYPE_LABELS[c.correction_type] : null,
    fmt(c.requested_check_in_at) ? `in ${fmt(c.requested_check_in_at)}` : null,
    fmt(c.requested_check_out_at) ? `out ${fmt(c.requested_check_out_at)}` : null,
  ].filter(Boolean);
  return parts.join(' · ');
};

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

const MyAttendancePage: React.FC = () => {
  const queryClient = useQueryClient();
  const now = new Date();
  const [activeTab, setActiveTab] = useState<AttendanceTab>('history');
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState<HistoryRow | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors: correctionErrors },
  } = useForm<CorrectionRequestFormData>({
    resolver: zodResolver(dayCorrectionSchema),
    defaultValues: EMPTY_FORM,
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
    mutationFn: (body: CorrectionRequestBody) =>
      body.kind === 'auto-checkout'
        ? submitCorrectionRequest(body.payload)
        : submitDayCorrection(body.payload),
    onSuccess: () => {
      showToast('Sent for approval', 'success');
      setCorrectionTarget(null);
      reset(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ['attendance', 'me', 'corrections'] });
      queryClient.invalidateQueries({ queryKey: ['attendance', 'me', 'history'] });
    },
    onError: (err) => {
      showToast(getErrMsg(err, 'Failed to submit correction request'), 'error');
    },
  });

  const openCorrectionModal = (item: HistoryRow) => {
    const { prefillIn, prefillOut } = dayTimes(item);
    setCorrectionTarget(item);
    reset({ checkIn: prefillIn, checkOut: prefillOut, correctionReason: '' });
  };

  const handleCorrectionSubmit = handleSubmit(
    (data) => {
      if (!correctionTarget) return;
      const body = buildCorrectionRequest(correctionTarget, {
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        reason: data.correctionReason,
      });
      if (!body) {
        showToast('Change the check-in or check-out time first', 'error');
        return;
      }
      submitCorrectionMutation.mutate(body);
    },
    (errs: FieldErrors<CorrectionRequestFormData>) => {
      const msg =
        errs.checkIn?.message ||
        errs.checkOut?.message ||
        errs.correctionReason?.message ||
        'Please check correction details';
      showToast(msg, 'error');
    },
  );

  const targetTimes = correctionTarget ? dayTimes(correctionTarget) : null;
  const correctionIntro = (() => {
    if (!correctionTarget || !targetTimes) return null;
    if (correctionTarget.auto_checkout_session_id)
      return 'You were checked out automatically. Set when you actually came in and left.';
    if (!targetTimes.originalIn && !targetTimes.originalOut)
      return 'No check-in was recorded. Enter the times you worked.';
    if (!targetTimes.originalOut) return 'No check-out was recorded. Enter when you left.';
    return 'Correct the times that are wrong.';
  })();

  const totalPages = Math.max(1, Math.ceil((historyData?.pagination?.total ?? 0) / 15));

  // Latest correction per attendance day, shown as a chip on that row. Day fixes
  // for absent days may have no record yet, so also index by date.
  const correctionByDay = new Map<string, CorrectionRow>();
  const remember = (key: string, req: CorrectionRow) => {
    const existing = correctionByDay.get(key);
    if (!existing || existing.created_at < req.created_at) correctionByDay.set(key, req);
  };
  for (const req of (correctionsData?.data ?? []) as CorrectionRow[]) {
    if (req.attendance_record_id) remember(`record:${req.attendance_record_id}`, req);
    if (req.attendance_date) remember(`date:${String(req.attendance_date).slice(0, 10)}`, req);
  }
  const correctionFor = (row: HistoryRow) =>
    correctionByDay.get(`record:${row.attendance_id}`) ?? correctionByDay.get(`date:${row.date}`);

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
                    {(historyData?.items as HistoryRow[] | undefined)?.map((row) => {
                      const correction = correctionFor(row);
                      const canFix = canFixDay(row) && correction?.approval_status !== 'PENDING';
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
                                  title={describeCorrection(correction)}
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
            <strong>{correctionTarget?.date}</strong> — {correctionIntro} Your manager approves the
            change.
          </p>
          <div className={styles.timeRow}>
            <div className={styles.field}>
              <label htmlFor="requested-checkin">Check-in</label>
              <input id="requested-checkin" type="time" {...register('checkIn')} required />
              {correctionErrors.checkIn?.message && (
                <span className={styles.errorText}>{correctionErrors.checkIn.message}</span>
              )}
            </div>
            <div className={styles.field}>
              <label htmlFor="requested-checkout">Check-out</label>
              <input id="requested-checkout" type="time" {...register('checkOut')} required />
              {correctionErrors.checkOut?.message && (
                <span className={styles.errorText}>{correctionErrors.checkOut.message}</span>
              )}
            </div>
          </div>
          <div className={styles.field}>
            <label htmlFor="correction-reason">Reason</label>
            <textarea
              id="correction-reason"
              rows={3}
              placeholder="e.g., The biometric device was down that morning"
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
