import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';

import styles from './ActionCell.module.scss';

interface ActionCellProps {
  employeeId: string;
  disabled?: boolean;
}

export const ActionCell = ({ employeeId, disabled }: ActionCellProps) => {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => !disabled && navigate(`/employee/profile/${employeeId}`)}
      className={styles.button}
      title={disabled ? 'Action disabled' : 'View Profile'}
      disabled={disabled}
    >
      <Eye size={16} />
    </button>
  );
};
