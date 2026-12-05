import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useGoogleAccount } from '../auth/googleAuthContext';
import { AccountSwitchDialog } from '../components/SyncDialogs';
import { useToast } from '../components/toastContext';
import { SyncContext } from './syncContext';
import { useDriveSync } from './useDriveSync';
import { plural } from '../utils/text';

// Owns the app's single Drive-sync state and reports its outcome as a
// toast, so feedback appears wherever Sync was tapped from (header on
// desktop, bottom bar on phones).
export function SyncProvider({ children }: { children: ReactNode }) {
  const { profile } = useGoogleAccount();
  const sync = useDriveSync(profile?.email ?? null);
  const { showToast } = useToast();

  // Stable across renders and always calls the latest syncNow, so a "Sync
  // now" button created before the profile finished updating (e.g. in the
  // toast shown right after sign-in) still syncs the signed-in account.
  const syncNowRef = useRef(sync.syncNow);
  useEffect(() => {
    syncNowRef.current = sync.syncNow;
  });
  const syncNow = useCallback(() => syncNowRef.current(), []);

  useEffect(() => {
    if (!sync.lastResult) return;
    showToast({
      tone: 'success',
      message: `Synced. ${plural(sync.lastResult.itemCount, 'item')} backed up in your Google Drive.`,
    });
  }, [sync.lastResult, showToast]);

  useEffect(() => {
    if (sync.error) showToast({ tone: 'error', message: sync.error });
  }, [sync.error, showToast]);

  const value = { ...sync, syncNow };

  return (
    <SyncContext.Provider value={value}>
      {children}
      {sync.pendingAccountSwitch && (
        <AccountSwitchDialog
          pending={sync.pendingAccountSwitch}
          unsyncedChanges={sync.unsyncedSinceLastSync}
          onChoose={sync.confirmAccountSwitch}
          onCancel={sync.cancelAccountSwitch}
        />
      )}
    </SyncContext.Provider>
  );
}
