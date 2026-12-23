/** "AB" from a first and last name; "?" when both are empty. */
export const getInitials = (firstName?: string | null, lastName?: string | null) =>
  `${(firstName ?? '').charAt(0)}${(lastName ?? '').charAt(0)}`.toUpperCase() || '?';

export const getFullName = (person: {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
}) => [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' ');
