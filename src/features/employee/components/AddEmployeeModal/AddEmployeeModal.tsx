import React, { useMemo, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';

import { Dialog, Button, Checkbox, NoDataFound } from '../../../../components/common';
import { Input } from '../../../../components/ui/Input/Input';
import { useEmployees } from '../../hooks/useEmployees';
import { MAX_PAGE_SIZE } from '../../api/employee';
import { useMapEmployee } from '../../hooks/useMapEmployee';
import { useDebounce } from '../../../../hooks/useDebounce';
import { getInitials } from '../../utils/employeeDisplay';

import styles from './AddEmployeeModal.module.scss';

import type { Employee } from '../../types/employeeType';

interface AddEmployeeModalProps {
  open: boolean;
  onClose: () => void;
  departmentId?: string;
  designationId?: string;
  /** Name of the department/designation employees are being added to */
  targetName?: string;
}

/**
 * "Add employees" to a department or designation. Current members are hidden;
 * anyone who already belongs to another one is shown with it and is moved.
 */
export const AddEmployeeModal: React.FC<AddEmployeeModalProps> = ({
  open,
  onClose,
  departmentId,
  designationId,
  targetName,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const debouncedSearch = useDebounce(searchQuery, 300);

  const noun = departmentId ? 'department' : 'designation';
  const targetId = departmentId ?? designationId;

  // Only while open: the modal is always mounted on the detail pages
  const { data: usersResponse, isLoading } = useEmployees(
    { limit: MAX_PAGE_SIZE, search: debouncedSearch.trim() || undefined },
    { enabled: open },
  );
  const { mutate: mapUsers, isPending } = useMapEmployee();

  const currentOf = (emp: Employee) =>
    departmentId
      ? { id: emp.departmentId, name: emp.department }
      : { id: emp.designationId, name: emp.designation };

  const candidates = useMemo(
    () =>
      (usersResponse?.data?.data ?? []).filter((emp) => {
        const currentId = departmentId ? emp.departmentId : emp.designationId;
        return currentId !== targetId;
      }),
    [usersResponse, departmentId, targetId],
  );

  const selectedIds = Object.keys(selected).filter((id) => selected[id]);
  const moveIds = selectedIds.filter((id) => {
    const emp = candidates.find((e) => e.id === id);
    return !!emp && !!currentOf(emp).id;
  });

  const handleClose = () => {
    setSearchQuery('');
    setSelected({});
    onClose();
  };

  const handleSubmit = () => {
    if (selectedIds.length === 0) return;
    mapUsers(
      { userIds: selectedIds, moveUserIds: moveIds, departmentId, designationId },
      { onSuccess: handleClose },
    );
  };

  const count = selectedIds.length;
  const actions = (
    <div className={styles.actions}>
      <Button
        variant="secondary"
        onClick={handleClose}
        type="button"
        className={styles.cancelAction}
        disabled={isPending}
      >
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleSubmit}
        type="button"
        className={styles.saveAction}
        isLoading={isPending}
        disabled={count === 0}
      >
        {count === 0 ? 'Add employees' : `Add ${count} ${count === 1 ? 'employee' : 'employees'}`}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={targetName ? `Add employees to ${targetName}` : 'Add employees'}
      open={open}
      onClose={handleClose}
      actions={actions}
      maxWidth="40rem"
      position="right"
    >
      <div className={styles.contentContainer}>
        <div className={styles.searchContainer}>
          <Input
            placeholder="Search by name or email"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search employees"
          />
        </div>

        {(usersResponse?.data?.meta?.total ?? 0) > MAX_PAGE_SIZE && (
          <p className={styles.limitNote}>
            Showing the first {MAX_PAGE_SIZE} employees. Search to find someone else.
          </p>
        )}

        {moveIds.length > 0 && (
          <p className={styles.moveNote} role="status">
            <ArrowRightLeft size={14} aria-hidden />
            {moveIds.length === 1
              ? `1 employee will be moved from their current ${noun}.`
              : `${moveIds.length} employees will be moved from their current ${noun}.`}
          </p>
        )}

        {isLoading ? (
          <ul className={styles.list} aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className={styles.skeletonRow} />
            ))}
          </ul>
        ) : candidates.length === 0 ? (
          <NoDataFound
            title={debouncedSearch ? 'No matching employees' : 'Everyone is already here'}
            description={
              debouncedSearch
                ? 'Try a different name or email.'
                : `All employees already belong to this ${noun}.`
            }
          />
        ) : (
          <ul className={styles.list}>
            {candidates.map((emp) => {
              const name = `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim() || emp.email;
              const current = currentOf(emp);
              const isChecked = !!selected[emp.id];
              const toggle = () => setSelected((prev) => ({ ...prev, [emp.id]: !prev[emp.id] }));
              return (
                <li key={emp.id}>
                  <div
                    className={`${styles.row} ${isChecked ? styles.rowSelected : ''}`}
                    onClick={toggle}
                  >
                    <span onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isChecked}
                        onChange={toggle}
                        aria-label={`Select ${name}`}
                      />
                    </span>
                    <span className={styles.avatar} aria-hidden>
                      {emp.avatar ? (
                        <img src={emp.avatar} alt="" />
                      ) : (
                        getInitials(emp.firstName, emp.lastName)
                      )}
                    </span>
                    <span className={styles.person}>
                      <span className={styles.name}>{name}</span>
                      <span className={styles.email}>{emp.email}</span>
                    </span>
                    <span className={styles.current}>
                      {current.name ? (
                        <>
                          {isChecked && <ArrowRightLeft size={12} aria-hidden />} {current.name}
                        </>
                      ) : (
                        <span className={styles.none}>No {noun}</span>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
};
