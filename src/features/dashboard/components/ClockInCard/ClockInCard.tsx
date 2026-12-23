import React from 'react';
import { LogIn, LogOut, Loader2, MapPin, MapPinOff } from 'lucide-react';

import { formatFullDate, getDayName } from '../../../../utils/timeUtils';
import { useAttendance } from '../../hooks/useAttendance';
import { useOrgSetupStatus } from '../../hooks/useOrgSetupStatus';
import { AppId } from '../../../../enum/app';
import { getCurrentAppId } from '../../../../utils/authUtils';
import { LiveTimer } from '../LiveTimer/LiveTimer';

import { LazyLateClockInModal } from './LazyLateClockInModal';
import styles from './ClockInCard.module.scss';

const LOCATION_MESSAGES = {
  requesting: 'Requesting location permission…',
  denied: 'Location access denied. Enable it in your browser to clock in.',
  unavailable: 'Geolocation is not supported by your browser.',
} as const;

export const ClockInCard: React.FC = () => {
  const {
    isClockedIn,
    isDayCompleted,
    requiresGps,
    retryLocation,
    timer,
    loading,
    actionLoading,
    error,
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

  // Clock-out is sent straight away: holding it back for an undo window could
  // lose it if the tab is closed, and there is no API to reverse a clock-out.
  const requestClockOut = () => void checkOut();

  const { data: setupData, isLoading: isSetupLoading } = useOrgSetupStatus();
  const currentAppId = getCurrentAppId();
  const isAdmin = currentAppId === AppId.ADMIN;
  const isSetupIncomplete = Boolean(isAdmin && setupData && setupData.completionPercentage < 100);

  const locationBlocked =
    requiresGps && (locationStatus === 'denied' || locationStatus === 'unavailable');
  const waitingForGps = requiresGps && locationStatus === 'requesting';
  const isDisabled =
    loading ||
    actionLoading ||
    waitingForGps ||
    locationBlocked ||
    isDayCompleted ||
    (isAdmin && isSetupLoading) ||
    isSetupIncomplete;

  return (
    <div className={styles.card}>
      <div className={styles.dateRow}>
        <span className={styles.date}>{formatFullDate()}</span>
        {attendanceStatus && (
          <span
            className={`${styles.statusBadge} ${styles[`status_${attendanceStatus.toLowerCase()}`]}`}
          >
            {attendanceStatus.replace(/_/g, ' ')}
          </span>
        )}
      </div>

      <div className={styles.timer}>{loading ? '--:--:--' : <LiveTimer timer={timer} />}</div>

      <div className={styles.shiftInfo}>
        <span className={styles.shiftDay}>{getDayName()}</span>
        {shiftDisplay && (
          <>
            <span className={styles.separator}>|</span>
            <span className={styles.shiftTime}>{shiftDisplay}</span>
          </>
        )}
      </div>

      {requiresGps && locationStatus !== 'granted' && (
        <p className={`${styles.locationNotice} ${locationBlocked ? styles.locationDenied : ''}`}>
          {locationBlocked ? (
            <MapPinOff size={13} />
          ) : (
            <MapPin size={13} className={styles.pinPulse} />
          )}
          {LOCATION_MESSAGES[locationStatus]}
          {locationBlocked && (
            <button type="button" onClick={retryLocation} className={styles.retryBtn}>
              Retry
            </button>
          )}
        </p>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {isSetupIncomplete && (
        <p className={`${styles.error} ${styles.setupNotice}`}>
          Please complete organisation setup to clock in.
        </p>
      )}

      <button
        className={`${styles.clockBtn} ${isClockedIn ? styles.clockOut : styles.clockIn}`}
        onClick={isClockedIn ? requestClockOut : checkIn}
        disabled={isDisabled}
      >
        {actionLoading ? (
          <Loader2 size={16} className={styles.spinner} />
        ) : isClockedIn ? (
          <LogOut size={16} strokeWidth={2.2} />
        ) : (
          <LogIn size={16} strokeWidth={2.2} />
        )}
        {isClockedIn ? 'Clock out' : isDayCompleted ? 'Shift completed' : 'Clock in'}
      </button>

      <div className={styles.totalTime}>
        {isClockedIn && checkInTime ? (
          <>
            Checked in at: <span>{checkInTime}</span>
          </>
        ) : (
          <>
            Worked today:{' '}
            <span>{loading ? '--:--' : <LiveTimer timer={timer} withSeconds={false} />}</span>
          </>
        )}
      </div>

      {preCheckData && (
        <LazyLateClockInModal
          key={`${preCheckData.current_time}-${isPreCheckModalOpen}`}
          isOpen={isPreCheckModalOpen}
          onClose={() => setIsPreCheckModalOpen(false)}
          onSubmit={confirmCheckIn}
          preCheckData={preCheckData}
          isLoading={actionLoading}
        />
      )}
    </div>
  );
};
