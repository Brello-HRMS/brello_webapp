import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Loader2 } from 'lucide-react';

import { PageHeader } from '../../components/common/PageHeader/PageHeader';
import { Button } from '../../components/common/Button/Button';
import { getHolidays } from '../../api/holidays';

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

const EmployeeHolidaysPage: React.FC = () => {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['employee-holidays', year],
    queryFn: () => getHolidays(year),
  });

  const allHolidays = useMemo(() => data?.all ?? [], [data]);
  const upcomingHolidays = useMemo(() => data?.upcoming ?? [], [data]);

  const holidayTypes = useMemo(() => {
    const types = new Set<string>();
    allHolidays.forEach((h) => {
      if (h.type) types.add(h.type);
    });
    return Array.from(types);
  }, [allHolidays]);

  const filteredHolidays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allHolidays.filter((h) => {
      const matchesType = !typeFilter || h.type === typeFilter;
      const matchesSearch =
        !q || h.name.toLowerCase().includes(q) || h.day.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [allHolidays, search, typeFilter]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Holiday Calendar"
        subtitle="View company holidays observed for your organization"
      />

      <div className={styles.controls}>
        <div className={styles.filterGroup}>
          <Button variant="outline" onClick={() => setYear((y) => y - 1)}>
            {year - 1}
          </Button>
          <Button variant="primary">{year}</Button>
          <Button variant="outline" onClick={() => setYear((y) => y + 1)}>
            {year + 1}
          </Button>
        </div>

        <div className={styles.filterGroup}>
          <input
            type="search"
            placeholder="Search holidays..."
            aria-label="Search holidays"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Types</option>
            {holidayTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {upcomingHolidays.length > 0 && year === currentYear && (
        <div>
          <h3 style={{ margin: '0 0 0.625rem', fontSize: 15 }}>Upcoming Holidays</h3>
          <div className={styles.upcomingGrid}>
            {upcomingHolidays.slice(0, 4).map((h) => (
              <div key={h.id} className={styles.upcomingCard}>
                <span className={styles.dateLabel}>
                  <CalendarDays size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                  {formatDisplayDate(h.date)} ({h.day})
                </span>
                <span className={styles.holidayName}>{h.name}</span>
                <span>
                  <span className={styles.typeBadge}>{h.type}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className={styles.stateBox}>
          <Loader2 size={22} />
          <p>Loading holiday calendar...</p>
        </div>
      ) : isError ? (
        <div className={styles.stateBox}>
          <p>Unable to load holidays right now.</p>
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : filteredHolidays.length === 0 ? (
        <div className={styles.stateBox}>
          <p>No holidays scheduled for {year}.</p>
        </div>
      ) : (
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
              {filteredHolidays.map((h) => (
                <tr key={h.id}>
                  <td>{formatDisplayDate(h.date)}</td>
                  <td>{h.day}</td>
                  <td>{h.name}</td>
                  <td>
                    <span className={styles.typeBadge}>{h.type}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default EmployeeHolidaysPage;
