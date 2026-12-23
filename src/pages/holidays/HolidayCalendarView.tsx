import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  Calendar as CalendarIcon,
  CheckCircle2,
  List,
  MoreHorizontal,
  PowerOff,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Calendar, momentLocalizer, type NavigateAction, type SlotInfo } from 'react-big-calendar';
import moment from 'moment';

import { Button } from '../../components/common/Button/Button';
import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { WarningModal } from '../../components/common/WarningModal/WarningModal';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Popover, type PopoverAction } from '../../components/common/Popover/Popover';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import {
  useActivateCalendar,
  useCalendarHolidays,
  useCalendars,
  useDeactivateCalendar,
  useDeleteCalendar,
  useDeleteHoliday,
} from '../../features/holidays/hooks/useHolidays';
import { AddHolidayDialog } from '../../features/holidays/components/AddHolidayDialog';
import { HOLIDAY_TYPE_LABELS } from '../../features/holidays/constants/holidayTypes';
import { DataTable } from '../../components/common/DataTable/DataTable';
import { useBreadcrumbLabel } from '../../hooks/useBreadcrumbLabel';
import { Loader } from '../../components/common/Loader/Loader';

import styles from './HolidayCalendarView.module.scss';

import type { Holiday, Calendar as CalendarType } from '../../features/holidays/types';

const localizer = momentLocalizer(moment);

const CustomToolbar = (toolbar: { date: Date; onNavigate: (action: NavigateAction) => void }) => {
  const goToBack = () => {
    toolbar.onNavigate('PREV');
  };
  const goToNext = () => {
    toolbar.onNavigate('NEXT');
  };
  const goToCurrent = () => {
    toolbar.onNavigate('TODAY');
  };

  const label = () => {
    const date = moment(toolbar.date);
    return (
      <div className={styles.toolbarTitleGroup}>
        <div className={styles.todayBadge}>
          <div className={styles.todayMonth}>{moment().format('MMM').toUpperCase()}</div>
          <div className={styles.todayDay}>{moment().format('DD')}</div>
        </div>
        <div className={styles.toolbarLabel}>
          <span className={styles.monthName}>
            {date.format('MMMM')} - {date.format('YYYY')}
          </span>
          <span className={styles.dateRange}>
            {date.startOf('month').format('MMM DD, YYYY')} -{' '}
            {date.endOf('month').format('MMM DD, YYYY')}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.customToolbar}>
      {label()}
      <div className={styles.toolbarActions}>
        <button className={styles.navBtn} onClick={goToBack}>
          <ChevronLeft size={20} />
        </button>
        <div className={styles.currentMonthBtn} onClick={goToCurrent}>
          <CalendarIcon size={18} />
          <span>{moment(toolbar.date).format('MMMM')}</span>
        </div>
        <button className={styles.navBtn} onClick={goToNext}>
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
};

const CustomDateHeader = ({ label, date }: { label: string; date: Date }) => {
  const isToday = moment(date).isSame(moment(), 'day');
  return <div className={`${styles.dateHeader} ${isToday ? styles.isToday : ''}`}>{label}</div>;
};

const HolidayEvent = ({ event }: { event: { title: string } }) => (
  <div className={styles.eventContent}>
    <span>{event.title}</span>
  </div>
);

const CALENDAR_COMPONENTS = {
  toolbar: CustomToolbar,
  event: HolidayEvent,
  month: {
    dateHeader: CustomDateHeader,
  },
};

const typeClass = (type?: string) => {
  switch (type) {
    case 'OPTIONAL':
      return styles.typeOptional;
    case 'COMPANY':
      return styles.typeCompany;
    default:
      return styles.typePublic;
  }
};

const HolidayCalendarView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const [holidayDialog, setHolidayDialog] = useState<{
    holiday: Holiday | null;
    date: string;
  } | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteCalendarOpen, setIsDeleteCalendarOpen] = useState(false);
  const [holidayToDelete, setHolidayToDelete] = useState<Holiday | null>(null);

  const { data: calendarsResponse } = useCalendars();
  const calendar = calendarsResponse?.data.find((c: CalendarType) => c.id === id);
  useBreadcrumbLabel(id, calendar?.name);
  const activateCalendarMutation = useActivateCalendar();
  const deactivateCalendarMutation = useDeactivateCalendar();
  const deleteCalendarMutation = useDeleteCalendar();
  const deleteHolidayMutation = useDeleteHoliday(id || '');

  const isActive = calendar ? calendar.status === 'ACTIVE' || calendar.is_active : false;

  // Open the calendar view on this month when it's the calendar's year, else January
  const displayDate = useMemo(() => {
    if (currentDate) return currentDate;
    const today = new Date();
    if (!calendar || calendar.year === today.getFullYear()) return today;
    return new Date(calendar.year, 0, 1);
  }, [currentDate, calendar]);

  const {
    data: holidays,
    isLoading,
    isError,
    refetch,
  } = useCalendarHolidays(
    id || '',
    viewMode === 'calendar' ? displayDate.getMonth() + 1 : undefined,
    undefined,
    viewMode === 'calendar' ? displayDate.getFullYear() : undefined,
  );

  const openAddHoliday = (date = '') => setHolidayDialog({ holiday: null, date });
  const openEditHoliday = (holiday: Holiday) => setHolidayDialog({ holiday, date: '' });

  const handleSelectSlot = (slot: SlotInfo) => {
    const date = moment(slot.start).format('YYYY-MM-DD');
    if (calendar && !date.startsWith(String(calendar.year))) return;
    openAddHoliday(date);
  };

  const handleConfirmDeleteCalendar = () => {
    if (!id) return;
    deleteCalendarMutation.mutate(id, {
      onSuccess: () => {
        setIsDeleteCalendarOpen(false);
        navigate('/attendance/holidays');
      },
    });
  };

  const handleConfirmDeleteHoliday = () => {
    if (!holidayToDelete) return;
    deleteHolidayMutation.mutate(holidayToDelete.id, {
      onSuccess: () => setHolidayToDelete(null),
    });
  };

  const events = (holidays || []).map((h: Holiday) => ({
    id: h.id,
    title: h.name,
    start: new Date(h.date),
    end: new Date(h.date),
    allDay: true,
    resource: h,
  }));

  const menuItems: PopoverAction[] = [
    ...(calendar && isActive
      ? [
          {
            icon: <PowerOff size={16} />,
            title: 'Deactivate',
            action: () => deactivateCalendarMutation.mutate(calendar.id),
          },
        ]
      : []),
    // The API refuses to delete the active calendar
    ...(!isActive
      ? [
          {
            icon: <Trash2 size={16} />,
            title: 'Delete calendar',
            action: () => setIsDeleteCalendarOpen(true),
            className: styles.dangerItem,
          },
        ]
      : []),
  ];

  const columns = [
    {
      header: 'Date',
      accessorKey: 'date',
      cell: (info: { getValue: () => unknown }) =>
        moment(info.getValue() as string).format('DD MMM YYYY, ddd'),
    },
    { header: 'Holiday', accessorKey: 'name' },
    {
      header: 'Type',
      accessorKey: 'type',
      cell: (info: { getValue: () => unknown }) => {
        const type = info.getValue() as string;
        return (
          <span className={`${styles.typeBadge} ${typeClass(type)}`}>
            {HOLIDAY_TYPE_LABELS[type] ?? type}
          </span>
        );
      },
    },
    { header: 'Description', accessorKey: 'description' },
    {
      header: '',
      id: 'actions',
      cell: (info: { row: { original: Holiday } }) => {
        const holiday = info.row.original;
        return (
          <button
            type="button"
            className={styles.deleteHolidayBtn}
            onClick={(e) => {
              e.stopPropagation();
              setHolidayToDelete(holiday);
            }}
            title="Delete holiday"
            aria-label={`Delete ${holiday.name}`}
          >
            <Trash2 size={16} />
          </button>
        );
      },
    },
  ];

  const holidayCount = calendar?.holiday_count ?? holidays?.length ?? 0;

  return (
    <div className={styles.container}>
      <PageHeader
        title={calendar?.name || 'Holiday calendar'}
        titleExtra={
          calendar ? (
            <span className={`${styles.statusBadge} ${isActive ? styles.statusActive : ''}`}>
              {isActive ? 'Active' : 'Inactive'}
            </span>
          ) : undefined
        }
        subtitle={
          calendar
            ? `${holidayCount} ${holidayCount === 1 ? 'holiday' : 'holidays'} in ${calendar.year}`
            : ''
        }
        actions={
          <div className={styles.actions}>
            <div className={styles.viewToggle} role="group" aria-label="View">
              <button
                type="button"
                className={`${styles.toggleBtn} ${viewMode === 'list' ? styles.active : ''}`}
                onClick={() => setViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
              >
                <List size={18} />
              </button>
              <button
                type="button"
                className={`${styles.toggleBtn} ${viewMode === 'calendar' ? styles.active : ''}`}
                onClick={() => setViewMode('calendar')}
                aria-label="Calendar view"
                aria-pressed={viewMode === 'calendar'}
              >
                <CalendarIcon size={18} />
              </button>
            </div>
            {calendar && !isActive && (
              <Button
                variant="outline"
                onClick={() => activateCalendarMutation.mutate(calendar.id)}
                isLoading={activateCalendarMutation.isPending}
                disabled={activateCalendarMutation.isPending}
              >
                <div className={styles.btnContent}>
                  <CheckCircle2 size={18} />
                  <span>Set as active</span>
                </div>
              </Button>
            )}
            <Button onClick={() => openAddHoliday()} variant="primary">
              <div className={styles.btnContent}>
                <Plus size={18} />
                <span>Add holiday</span>
              </div>
            </Button>
            {calendar && menuItems.length > 0 && (
              <Popover
                isOpen={isMenuOpen}
                setIsOpen={setIsMenuOpen}
                items={menuItems}
                trigger={
                  <button
                    type="button"
                    className={styles.moreBtn}
                    aria-label="More actions"
                    title="More actions"
                  >
                    <MoreHorizontal size={18} />
                  </button>
                }
              />
            )}
          </div>
        }
      />

      <div className={styles.content}>
        {isError ? (
          <ErrorState
            title="Couldn't load holidays"
            onRetry={() => {
              void refetch();
            }}
          />
        ) : viewMode === 'calendar' ? (
          isLoading ? (
            <div className={styles.loading}>
              <Loader size="md" />
            </div>
          ) : (
            <div className={styles.calendarContainer}>
              <p className={styles.calendarHint}>Click a day to add a holiday on it.</p>
              <Calendar
                localizer={localizer}
                events={events}
                startAccessor="start"
                endAccessor="end"
                date={displayDate}
                onNavigate={(date) => setCurrentDate(date)}
                components={CALENDAR_COMPONENTS}
                style={{ height: 'calc(100vh - 19rem)' }}
                selectable
                onSelectSlot={handleSelectSlot}
                onSelectEvent={(event: { resource?: Holiday }) => {
                  if (event.resource) openEditHoliday(event.resource);
                }}
                eventPropGetter={(event: { resource?: Holiday }) => ({
                  className: `${styles.holidayEvent} ${typeClass(event.resource?.type)}`,
                })}
              />
            </div>
          )
        ) : (
          <div className={styles.tableContainer}>
            <DataTable
              data={holidays || []}
              columns={columns}
              isLoading={isLoading}
              onRowClick={openEditHoliday}
              emptyMessage={
                <div className={styles.emptyState}>
                  <p>No holidays in this calendar yet.</p>
                  <Button variant="primary" onClick={() => openAddHoliday()}>
                    <div className={styles.btnContent}>
                      <Plus size={18} />
                      <span>Add holiday</span>
                    </div>
                  </Button>
                </div>
              }
            />
          </div>
        )}
      </div>

      {holidayDialog && (
        <AddHolidayDialog
          key={holidayDialog.holiday?.id ?? `new-${holidayDialog.date}`}
          open
          onClose={() => setHolidayDialog(null)}
          calendarId={id || ''}
          calendarYear={calendar?.year}
          editingHoliday={holidayDialog.holiday}
          initialDate={holidayDialog.date}
        />
      )}

      <WarningModal
        isOpen={isDeleteCalendarOpen}
        onClose={() => setIsDeleteCalendarOpen(false)}
        title="Delete calendar?"
        description="This calendar and all of its holidays will be removed."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={handleConfirmDeleteCalendar}
        isActionLoading={deleteCalendarMutation.isPending}
      />

      <WarningModal
        isOpen={Boolean(holidayToDelete)}
        onClose={() => setHolidayToDelete(null)}
        title="Delete holiday?"
        description={holidayToDelete ? `"${holidayToDelete.name}" will be removed.` : ''}
        actionLabel="Delete"
        actionVariant="danger"
        onAction={handleConfirmDeleteHoliday}
        isActionLoading={deleteHolidayMutation.isPending}
      />
    </div>
  );
};

export default HolidayCalendarView;
