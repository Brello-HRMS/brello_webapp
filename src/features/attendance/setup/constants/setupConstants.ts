export enum TabType {
  SHIFTS = 'shifts',
  WEEKLY_OFFS = 'weeklyOffs',
  RULES = 'rules',
  ASSIGN = 'assign',
}

export const tabs: { id: TabType; label: string; number: number }[] = [
  { id: TabType.SHIFTS, label: 'Shifts', number: 1 },
  { id: TabType.WEEKLY_OFFS, label: 'Weekly offs', number: 2 },
  { id: TabType.RULES, label: 'Rules', number: 3 },
  { id: TabType.ASSIGN, label: 'Assign', number: 4 },
];

export const getTitleAndSubtitle = (tab: TabType) => {
  switch (tab) {
    case TabType.SHIFTS:
      return { title: 'Shifts', subtitle: 'Define working hours for your team.' };
    case TabType.WEEKLY_OFFS:
      return { title: 'Weekly offs', subtitle: 'Which days are off each week.' };
    case TabType.RULES:
      return { title: 'Attendance rules', subtitle: 'Overtime and check-in rules.' };
    case TabType.ASSIGN:
      return {
        title: 'Assign rules',
        subtitle: 'Choose which departments or employees each rule applies to.',
      };
    default:
      return { title: 'Attendance setup', subtitle: 'Configure attendance.' };
  }
};
