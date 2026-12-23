import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  PowerOff,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import moment from 'moment';

import { Button } from '../../../components/common/Button/Button';
import { Popover, type PopoverAction } from '../../../components/common/Popover/Popover';

import styles from './HolidayCard.module.scss';

import type { Calendar } from '../types';

interface HolidayCardProps {
  calendar: Calendar;
  onEdit: (calendar: Calendar) => void;
  onDelete: (id: string) => void;
  onActivate: (id: string) => void;
  onDeactivate?: (id: string) => void;
  isActivating?: boolean;
}

export const HolidayCard: React.FC<HolidayCardProps> = ({
  calendar,
  onEdit,
  onDelete,
  onActivate,
  onDeactivate,
  isActivating = false,
}) => {
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const openCalendar = () => {
    navigate(`/attendance/holidays/${calendar.id}`);
  };

  const isActive = calendar.status === 'ACTIVE' || calendar.is_active;

  const menuItems: PopoverAction[] = [
    { icon: <Pencil size={16} />, title: 'Edit name or year', action: () => onEdit(calendar) },
    ...(isActive && onDeactivate
      ? [
          {
            icon: <PowerOff size={16} />,
            title: 'Deactivate',
            action: () => onDeactivate(calendar.id),
          },
        ]
      : []),
    // The API refuses to delete the active calendar, so only offer it when inactive
    ...(!isActive
      ? [
          {
            icon: <Trash2 size={16} />,
            title: 'Delete calendar',
            action: () => onDelete(calendar.id),
            className: styles.dangerItem,
          },
        ]
      : []),
  ];

  const holidayCount = calendar.holiday_count || 0;

  return (
    <div
      className={`${styles.card} ${isActive ? styles.active : ''}`}
      onClick={openCalendar}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          openCalendar();
        }
      }}
      role="link"
      tabIndex={0}
    >
      <div className={styles.topRow}>
        <div className={styles.countryInfo}>
          <span>{calendar.name.replace(/ - \d{4}$/, '')}</span>
        </div>
        <div className={styles.topRight} onClick={(e) => e.stopPropagation()}>
          <span className={`${styles.badge} ${isActive ? styles.active : styles.inactive}`}>
            {isActive ? 'Active' : 'Inactive'}
          </span>
          <Popover
            isOpen={isMenuOpen}
            setIsOpen={setIsMenuOpen}
            items={menuItems}
            trigger={
              <button
                type="button"
                className={styles.actionBtn}
                aria-label="Calendar actions"
                title="More actions"
              >
                <MoreHorizontal size={18} />
              </button>
            }
          />
        </div>
      </div>

      <h2 className={styles.year}>{calendar.year}</h2>

      <div className={styles.middleContent}>
        <div className={styles.statItem}>
          <CalendarIcon size={18} />
          <span>
            {holidayCount} {holidayCount === 1 ? 'holiday' : 'holidays'} scheduled
          </span>
        </div>
        <div className={styles.statItem}>
          <RefreshCw size={18} />
          <span>Modified {moment(calendar.updated_at).fromNow()}</span>
        </div>
      </div>

      {!isActive && (
        <>
          <div className={styles.divider} />
          <div className={styles.bottomRow} onClick={(e) => e.stopPropagation()}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onActivate(calendar.id)}
              isLoading={isActivating}
              disabled={isActivating}
            >
              <span className={styles.btnContent}>
                <CheckCircle2 size={16} />
                Set as active
              </span>
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
