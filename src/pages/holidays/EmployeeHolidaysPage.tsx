import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { ErrorState } from '../../components/common/ErrorState/ErrorState';
import { Loader } from '../../components/common/Loader/Loader';
import { getHolidays } from '../../api/holidays';
import { HOLIDAY_TYPE_LABELS } from '../../features/holidays/constants/holidayTypes';

import styles from './EmployeeHolidaysPage.module.scss';

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const typeLabel = (type: string) => HOLIDAY_TYPE_LABELS[type] ?? type;

const EmployeeHolidaysPage: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [typeFilter, setTypeFilter] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['employee-holidays', year],
    queryFn: () => getHolidays(year),
  });

  const allHolidays = useMemo(
    () => [...(data?.all ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [data],
  );

  // Only the current year has a meaningful "next" holiday
  const nextHoliday = useMemo(() => {
    if (year !== currentYear) return undefined;
    return [...(data?.upcoming ?? [])].sort((a, b) => a.date.localeCompare(b.date))[0];
  }, [data, year, currentYear]);

  const holidayTypes = useMemo(() => {
    const types = new Set<string>();
    allHolidays.forEach((h) => {
      if (h.type) types.add(h.type);
    });
    return Array.from(types);
  }, [allHolidays]);

  const filteredHolidays = useMemo(
    () => allHolidays.filter((h) => !typeFilter || h.type === typeFilter),
    [allHolidays, typeFilter],
  );

  const changeYear = (delta: number) => {
    setYear((y) => y + delta);
    setTypeFilter('');
  };

  const renderBody = () => {
    if (isLoading) {
      return (
        <div className={styles.stateBox}>
          <Loader size="md" />
        </div>
      );
    }
    if (isError) {
      return (
        <ErrorState
          title="Couldn't load holidays"
          onRetry={() => {
            void refetch();
          }}
        />
      );
    }
    if (allHolidays.length === 0) {
      return (
        <div className={styles.stateBox}>
          <p>No holidays have been published for {year} yet.</p>
        </div>
      );
    }
    if (filteredHolidays.length === 0) {
      return (
        <div className={styles.stateBox}>
          <p>
            No {typeLabel(typeFilter).toLowerCase()} holidays in {year}.
          </p>
          <Button variant="outline" onClick={() => setTypeFilter('')}>
            Show all types
          </Button>
        </div>
      );
    }
    return (
      <div className={styles.tableCard}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Day</th>
              <th>Holiday</th>
              <th>Type</th>
            </tr>
          </thead>
          <tbody>
            {filteredHolidays.map((h) => {
              const isNext = nextHoliday?.id === h.id;
              return (
                <tr key={h.id} className={isNext ? styles.nextRow : undefined}>
                  <td>{formatDisplayDate(h.date)}</td>
                  <td>{h.day}</td>
                  <td>
                    {h.name}
                    {isNext && <span className={styles.nextTag}>Next</span>}
                  </td>
                  <td>
                    <span className={styles.typeBadge}>{typeLabel(h.type)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Holidays" subtitle="Company holidays for your organisation" />

      <div className={styles.controls}>
        <div className={styles.yearStepper}>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => changeYear(-1)}
            aria-label="Previous year"
          >
            <ChevronLeft size={18} />
          </button>
          <span className={styles.yearLabel} aria-live="polite">
            {year}
          </span>
          <button
            type="button"
            className={styles.stepBtn}
            onClick={() => changeYear(1)}
            aria-label="Next year"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {holidayTypes.length > 1 && (
          <div className={styles.filterGroup}>
            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              {holidayTypes.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {nextHoliday && (
        <div className={styles.nextCard}>
          <CalendarDays size={20} className={styles.nextIcon} />
          <div>
            <span className={styles.dateLabel}>
              Next holiday · {formatDisplayDate(nextHoliday.date)} ({nextHoliday.day})
            </span>
            <span className={styles.holidayName}>{nextHoliday.name}</span>
          </div>
        </div>
      )}

      {renderBody()}
    </div>
  );
};

export default EmployeeHolidaysPage;
