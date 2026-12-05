import { createContext, useContext } from 'react';
import type { UseDriveSyncResult } from './useDriveSync';

export const SyncContext = createContext<UseDriveSyncResult | null>(null);

// The one shared Drive-sync state (see SyncProvider), used by both the
// header account menu and the mobile bottom bar's Sync button.
export function useSync(): UseDriveSyncResult {
  const value = useContext(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider.');
  return value;
}
