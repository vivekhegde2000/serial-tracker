import { plural } from '../utils/text';
import { formatShortDateTime } from '../utils/date';
import type { UseDriveSyncResult } from './useDriveSync';

// One-line sync status shown next to the account ("Synced 11:01 AM").
export function syncStatusText(sync: UseDriveSyncResult): string {
  if (sync.status === 'syncing') return 'Syncing…';
  if (!sync.lastSyncedAt) return 'Not synced yet';
  if (sync.unsyncedCount > 0) return `${plural(sync.unsyncedCount, 'change')} not synced`;
  return `Synced ${formatShortDateTime(sync.lastSyncedAt)}`;
}

// True when the account has synced before but has local changes since,
// shown as a dot on the Sync button / avatar.
export function hasPendingChanges(sync: UseDriveSyncResult): boolean {
  return sync.status !== 'syncing' && Boolean(sync.lastSyncedAt) && sync.unsyncedCount > 0;
}
