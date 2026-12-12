import React, { useState } from 'react';
import { Plus } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { NoDataFound } from '../../components/common/NoDataFound/NoDataFound';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import {
  useCalendars,
  useActivateCalendar,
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
  const { data: calendarsResponse, isLoading } = useCalendars();
  const activateCalendarMutation = useActivateCalendar();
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

  return (
    <div className={styles.container}>
      {calendars.length !== 0 && (
        <PageHeader
          title="Holidays"
          subtitle="Manage company holiday calendar"
          actions={
            <Button onClick={handleAddCalendar} variant="primary">
              <div className={styles.btnContent}>
                <Plus size={18} />
                <span>Add Holiday Calendar</span>
              </div>
            </Button>
          }
        />
      )}

      <div className={styles.content}>
        {isLoading ? (
          <div>Loading...</div>
        ) : calendars.length === 0 ? (
          <NoDataFound
            title="No Calendars Added Yet"
            description="Create your first calendar to manage holidays, events, and working days for your organization."
            buttonText="Add Holiday Calendar"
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
        title="Delete Holiday Calendar"
        description="Are you sure you want to delete this calendar? All holidays in this calendar will be removed."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={handleConfirmDeleteCalendar}
        isActionLoading={deleteCalendarMutation.isPending}
      />
    </div>
  );
};

export default HolidaysPage;
