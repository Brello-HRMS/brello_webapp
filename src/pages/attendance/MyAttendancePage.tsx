import React, { useState } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, LogIn, LogOut, RefreshCw } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { Dialog } from '../../components/common/Dialog/Dialog';
import {
  getMyAttendanceHistory,
  getMyCorrectionRequests,
  getMyTeamToday,
  getMyWeekSummary,
  submitCorrectionRequest,
  type AttendanceHistoryItem,
} from '../../api/attendance';
import { useAttendance } from '../../features/dashboard/hooks/useAttendance';
import { LazyLateClockInModal } from '../../features/dashboard/components/ClockInCard/LazyLateClockInModal';
import { showToast } from '../../features/ToastFeature/ShowToast';
import { correctionRequestSchema } from '../../features/attendance/validation/attendanceSchemas';
import { LiveTimer } from '../../features/dashboard/components/LiveTimer/LiveTimer';

import styles from './MyAttendancePage.module.scss';

type CorrectionRequestFormData = z.infer<typeof correctionRequestSchema>;

type AttendanceTab = 'history' | 'corrections' | 'team';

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

  const { data: correctionsData, isLoading: isCorrectionsLoading } = useQuery({
    queryKey: ['attendance', 'me', 'corrections'],
    queryFn: () => getMyCorrectionRequests({ page: 1, limit: 25 }),
  });

  const { data: teamToday } = useQuery({
    queryKey: ['attendance', 'me', 'team', 'today'],
    queryFn: () => getMyTeamToday(),
  });

  const submitCorrectionMutation = useMutation({
    mutationFn: submitCorrectionRequest,
    onSuccess: () => {
      showToast('Correction request submitted', 'success');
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

  return (
    <div className={styles.page}>
      <PageHeader
        title="My Attendance"
        subtitle="Track daily check-ins, attendance history, team presence, and auto-checkout corrections"
      />

      <div className={styles.summaryRow}>
        <div className={`${styles.card} ${styles.clockCard}`}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className={styles.metaText}>
                {shiftDisplay ? `Shift: ${shiftDisplay}` : 'Today'}
              </span>
              {attendanceStatus && <span className={styles.statusPill}>{attendanceStatus}</span>}
            </div>
            <div className={styles.timerValue} style={{ marginTop: 8 }}>
              <Clock size={22} style={{ marginRight: 8, verticalAlign: 'middle' }} />
              <LiveTimer timer={timer} />
            </div>
            {checkInTime && (
              <p className={styles.metaText} style={{ margin: '0.375rem 0 0' }}>
                Checked in at {checkInTime}
              </p>
            )}
            {requiresGps && locationStatus === 'denied' && (
              <p className={styles.metaText} style={{ color: '#dc2626', marginTop: 6 }}>
                Location access is required by your attendance rule.
              </p>
            )}
            {clockError && (
              <p className={styles.metaText} style={{ color: '#dc2626', marginTop: 6 }}>
                {clockError}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {!isClockedIn && !isDayCompleted && (
              <Button variant="primary" disabled={actionLoading} onClick={checkIn}>
                <LogIn size={16} />
                <span>{actionLoading ? 'Checking In...' : 'Check In'}</span>
              </Button>
            )}
            {isClockedIn && (
              <Button variant="primary" disabled={actionLoading} onClick={checkOut}>
                <LogOut size={16} />
                <span>{actionLoading ? 'Checking Out...' : 'Check Out'}</span>
              </Button>
            )}
            {requiresGps && locationStatus === 'denied' && (
              <Button variant="outline" onClick={retryLocation}>
                <RefreshCw size={15} />
                <span>Retry Location</span>
              </Button>
            )}
          </div>
        </div>

        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>This Week</h3>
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
                <span>{day.status}</span>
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
          Attendance History
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'corrections' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('corrections')}
        >
          Correction Requests ({correctionsData?.total ?? 0})
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'team' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('team')}
        >
          Team Today
        </button>
      </div>

      {activeTab === 'history' && (
        <div className={styles.card}>
          <div className={styles.filtersRow}>
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => {
                setMonth(Number(e.target.value));
                setPage(1);
              }}
            >
              {MONTHS.map((label, idx) => (
                <option key={label} value={idx + 1}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Year"
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setPage(1);
              }}
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="ABSENT">Absent</option>
              <option value="ON_LEAVE">On Leave</option>
            </select>
          </div>

          {isHistoryLoading ? (
            <p className={styles.metaText}>Loading attendance history...</p>
          ) : isHistoryError ? (
            <div>
              <p className={styles.metaText}>Failed to load attendance history.</p>
              <Button variant="outline" onClick={() => refetchHistory()}>
                Retry
              </Button>
            </div>
          ) : (historyData?.items ?? []).length === 0 ? (
            <p className={styles.metaText}>No attendance records found for the selected filter.</p>
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Check In</th>
                      <th>Check Out</th>
                      <th>Worked</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Location</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData?.items.map((row) => (
                      <tr key={row.attendance_id}>
                        <td>{row.date}</td>
                        <td>{row.check_in || '—'}</td>
                        <td>{row.check_out || '—'}</td>
                        <td>{row.worked_hours || '0:00'}</td>
                        <td>{row.attendance_mode}</td>
                        <td>
                          <span className={styles.statusPill}>{row.attendance_status}</span>
                        </td>
                        <td>{row.check_in_location || row.office_name || '—'}</td>
                        <td>
                          {row.auto_checkout_session_id ? (
                            <Button variant="outline" onClick={() => openCorrectionModal(row)}>
                              Request Correction
                            </Button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.pagination}>
                <span>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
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

      {activeTab === 'corrections' && (
        <div className={styles.card}>
          {isCorrectionsLoading ? (
            <p className={styles.metaText}>Loading correction requests...</p>
          ) : (correctionsData?.data ?? []).length === 0 ? (
            <p className={styles.metaText}>
              You have not submitted any auto-checkout correction requests.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Auto Checkout</th>
                    <th>Requested Checkout</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Reviewer Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {correctionsData?.data.map((req) => (
                    <tr key={req.id}>
                      <td>{new Date(req.auto_checkout_at).toLocaleString()}</td>
                      <td>{new Date(req.requested_check_out_at).toLocaleString()}</td>
                      <td>{req.employee_reason}</td>
                      <td>
                        <span className={styles.statusPill}>{req.approval_status}</span>
                      </td>
                      <td>{req.reviewer_notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'team' && (
        <div className={styles.teamGrid}>
          <div className={styles.card}>
            <h3 style={{ margin: 0, fontSize: 15 }}>
              Checked In Today ({teamToday?.loggedIn.length ?? 0})
            </h3>
            <div className={styles.teamList}>
              {(teamToday?.loggedIn ?? []).map((member) => (
                <div key={member.id} className={styles.teamItem}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{member.name}</strong>
                    <div className={styles.metaText}>
                      {member.designation || member.department || 'Team Member'}
                    </div>
                  </div>
                  <span className={styles.statusPill}>{member.time || member.status}</span>
                </div>
              ))}
              {(teamToday?.loggedIn ?? []).length === 0 && (
                <p className={styles.metaText}>No teammates checked in yet.</p>
              )}
            </div>
          </div>

          <div className={styles.card}>
            <h3 style={{ margin: 0, fontSize: 15 }}>
              Not Checked In ({teamToday?.notLoggedIn.length ?? 0})
            </h3>
            <div className={styles.teamList}>
              {(teamToday?.notLoggedIn ?? []).map((member) => (
                <div key={member.id} className={styles.teamItem}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{member.name}</strong>
                    <div className={styles.metaText}>
                      {member.designation || member.department || 'Team Member'}
                    </div>
                  </div>
                  <span className={styles.statusPill}>{member.status}</span>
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
        title="Request Auto-Checkout Correction"
        onClose={() => setCorrectionTarget(null)}
      >
        <form className={styles.modalForm} onSubmit={handleCorrectionSubmit}>
          <p className={styles.metaText} style={{ margin: 0 }}>
            Attendance date: <strong>{correctionTarget?.date}</strong>
          </p>
          <div className={styles.field}>
            <label htmlFor="requested-checkout">Actual Check-Out Time</label>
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
            <label htmlFor="correction-reason">Reason (min 10 characters)</label>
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCorrectionTarget(null)}
              disabled={submitCorrectionMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitCorrectionMutation.isPending}>
              {submitCorrectionMutation.isPending ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default MyAttendancePage;
