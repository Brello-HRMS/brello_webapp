import React, { useState } from 'react';
import { Plus } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { NoDataFound } from '../../components/common/NoDataFound/NoDataFound';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Loader } from '../../components/common/Loader/Loader';
import {
  useCalendars,
  useActivateCalendar,
  useDeactivateCalendar,
  useDeleteCalendar,
} from '../../features/holidays/hooks/useHolidays';
import { HolidayCard } from '../../features/holidays/components/HolidayCard';
import { AddCalendarDialog } from '../../features/holidays/components/AddCalendarDialog';
import noCalendarFoundImage from '../../assets/svg/holiday/no_calendar_found.svg';

import styles from './HolidaysPage.module.scss';

import type { Calendar } from '../../features/holidays/types';

const HolidaysPage: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCalendar, setEditingCalendar] = useState<Calendar | null>(null);
  const [calendarToDelete, setCalendarToDelete] = useState<string | null>(null);
  const { data: calendarsResponse, isLoading, isError, refetch } = useCalendars();
  const activateCalendarMutation = useActivateCalendar();
  const deactivateCalendarMutation = useDeactivateCalendar();
  const deleteCalendarMutation = useDeleteCalendar();

  const calendars = calendarsResponse?.data || [];

  const handleAddCalendar = () => {
    setEditingCalendar(null);
    setIsAddModalOpen(true);
  };

  const handleEditCalendar = (calendar: Calendar) => {
    setEditingCalendar(calendar);
    setIsAddModalOpen(true);
  };

  const handleDeleteCalendar = (id: string) => {
    setCalendarToDelete(id);
  };

  const handleConfirmDeleteCalendar = () => {
    if (!calendarToDelete) return;
    deleteCalendarMutation.mutate(calendarToDelete, {
      onSuccess: () => setCalendarToDelete(null),
    });
  };

  const handleActivateCalendar = (id: string) => {
    activateCalendarMutation.mutate(id);
  };

  const handleDeactivateCalendar = (id: string) => {
    deactivateCalendarMutation.mutate(id);
  };

  return (
    <div className={styles.container}>
      {calendars.length !== 0 && (
        <PageHeader
          title="Holidays"
          subtitle="One active calendar per year is shown to employees"
          actions={
            <Button onClick={handleAddCalendar} variant="primary">
              <div className={styles.btnContent}>
                <Plus size={18} />
                <span>Add calendar</span>
              </div>
            </Button>
          }
        />
      )}

      <div className={styles.content}>
        {isLoading ? (
          <div className={styles.loading}>
            <Loader size="md" />
          </div>
        ) : isError ? (
          <ErrorState
            title="Couldn't load holiday calendars"
            onRetry={() => {
              void refetch();
            }}
          />
        ) : calendars.length === 0 ? (
          <NoDataFound
            title="No calendars yet"
            description="Create a calendar for the year, add your holidays, then set it as active so employees can see it."
            buttonText="Add calendar"
            onButtonClick={handleAddCalendar}
            noDataImage={noCalendarFoundImage}
            noDataImageAlt="No calendars"
          />
        ) : (
          <div className={styles.calendarList}>
            {calendars.map((calendar: Calendar) => (
              <HolidayCard
                key={calendar.id}
                calendar={calendar}
                onEdit={handleEditCalendar}
                onDelete={handleDeleteCalendar}
                onActivate={handleActivateCalendar}
                onDeactivate={handleDeactivateCalendar}
                isActivating={
                  activateCalendarMutation.isPending &&
                  activateCalendarMutation.variables === calendar.id
                }
              />
            ))}
          </div>
        )}
      </div>

      <AddCalendarDialog
        key={editingCalendar?.id ?? (isAddModalOpen ? 'new' : 'closed')}
        open={isAddModalOpen}
        editingCalendar={editingCalendar}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingCalendar(null);
        }}
      />

      <WarningModal
        isOpen={Boolean(calendarToDelete)}
        onClose={() => setCalendarToDelete(null)}
        title="Delete calendar?"
        description="This calendar and all of its holidays will be removed."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={handleConfirmDeleteCalendar}
        isActionLoading={deleteCalendarMutation.isPending}
      />
    </div>
  );
};

export default HolidaysPage;
