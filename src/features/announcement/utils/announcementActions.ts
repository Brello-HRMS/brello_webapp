import { AnnouncementStatus } from '../types/announcementTypes';

import type { Announcement } from '../types/announcementTypes';

/** Which actions make sense for an announcement in its current state. */
export const announcementActionsFor = (a: Pick<Announcement, 'status'>) => ({
  canEdit: a.status === AnnouncementStatus.DRAFT || a.status === AnnouncementStatus.SCHEDULED,
  canPublishNow: a.status === AnnouncementStatus.DRAFT || a.status === AnnouncementStatus.SCHEDULED,
  canArchive: a.status === AnnouncementStatus.PUBLISHED,
  canDelete: a.status === AnnouncementStatus.DRAFT,
});
