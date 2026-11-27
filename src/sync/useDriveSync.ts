import { useCallback, useState } from "react";
import { GOOGLE_CLIENT_ID } from "../auth/useGoogleAuth";
import { forgetCachedSyncFileId } from "./driveClient";
import { getDriveAccessToken } from "./driveToken";
import { isSameGoogleAccount, runSync } from "./syncEngine";

const LAST_SYNCED_STORAGE_KEY = "item-serial-tracker:last-synced-at";

// The Google account this device's local items were last merged with.
// Belongs to the local data, not the sign-in session, so it deliberately
// survives sign-out: that's how a different account signing in later on
// the same device is detected before its Drive gets this device's items.
const SYNCED_ACCOUNT_STORAGE_KEY = "item-serial-tracker:synced-account";

export type DriveSyncStatus = "idle" | "syncing" | "error";

export interface PendingAccountSwitch {
  /** Account this device's items were last synced with. */
  from: string;
  /** Account currently signed in, which the next sync would merge into. */
  to: string;
}

interface UseDriveSyncResult {
  status: DriveSyncStatus;
  error: string | null;
  lastSyncedAt: string | null;
  pendingAccountSwitch: PendingAccountSwitch | null;
  syncNow: () => Promise<void>;
  confirmAccountSwitch: () => Promise<void>;
  cancelAccountSwitch: () => void;
  clearSyncSession: () => void;
}

export function useDriveSync(accountEmail: string | null): UseDriveSyncResult {
  const [status, setStatus] = useState<DriveSyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() =>
    localStorage.getItem(LAST_SYNCED_STORAGE_KEY),
  );
  const [pendingAccountSwitch, setPendingAccountSwitch] = useState<PendingAccountSwitch | null>(null);

  const runSyncFor = useCallback(async (email: string) => {
    if (!GOOGLE_CLIENT_ID) return;
    setStatus("syncing");
    setError(null);
    setPendingAccountSwitch(null);
    try {
      const accessToken = await getDriveAccessToken(GOOGLE_CLIENT_ID, email);
      await runSync(accessToken, email);
      const now = new Date().toISOString();
      localStorage.setItem(LAST_SYNCED_STORAGE_KEY, now);
      localStorage.setItem(SYNCED_ACCOUNT_STORAGE_KEY, email);
      setLastSyncedAt(now);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Sync failed. Please try again.");
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!accountEmail) return;
    const previous = localStorage.getItem(SYNCED_ACCOUNT_STORAGE_KEY);
    if (previous && !isSameGoogleAccount(previous, accountEmail)) {
      setError(null);
      setPendingAccountSwitch({ from: previous, to: accountEmail });
      return;
    }
    await runSyncFor(accountEmail);
  }, [accountEmail, runSyncFor]);

  const confirmAccountSwitch = useCallback(async () => {
    if (!accountEmail) return;
    await runSyncFor(accountEmail);
  }, [accountEmail, runSyncFor]);

  const cancelAccountSwitch = useCallback(() => {
    setPendingAccountSwitch(null);
  }, []);

  // Forgets everything tied to the signed-in account's Drive -- the cached
  // sync-file id and "last synced" time -- so the next account to sign in on
  // this device starts clean instead of reusing another account's file id.
  const clearSyncSession = useCallback(() => {
    forgetCachedSyncFileId();
    localStorage.removeItem(LAST_SYNCED_STORAGE_KEY);
    setLastSyncedAt(null);
    setStatus("idle");
    setError(null);
    setPendingAccountSwitch(null);
  }, []);

  return {
    status,
    error,
    lastSyncedAt,
    pendingAccountSwitch,
    syncNow,
    confirmAccountSwitch,
    cancelAccountSwitch,
    clearSyncSession,
  };
}
