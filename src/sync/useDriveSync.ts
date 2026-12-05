import { useCallback, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { GOOGLE_CLIENT_ID } from "../auth/useGoogleAuth";
import { isSameGoogleAccount } from "../auth/sameAccount";
import { forgetCachedDriveAccessToken, getDriveAccessToken } from "./driveToken";
import { GoogleAccessExpiredError } from "./googleFetch";
import { clearAllLocalData, readLocalSyncState, writeLocalSyncState } from "./localSyncState";
import type { LocalSyncState } from "./localSyncState";
import { runSync } from "./syncEngine";
import type { SyncMode, SyncResult } from "./syncEngine";

export type DriveSyncStatus = "idle" | "syncing" | "error";

export interface PendingAccountSwitch {
  /** Account this device's items were last synced with. */
  from: string;
  /** Account currently signed in. */
  to: string;
}

interface LocalCounts {
  /** Items shown in the app (not deleted). */
  active: number;
  /**
   * Changes (edits, additions, deletions) not yet in the Drive of the
   * account this device last synced with. Never synced: every active item.
   */
  unsyncedSinceLastSync: number;
}

export interface UseDriveSyncResult {
  status: DriveSyncStatus;
  error: string | null;
  /** Last successful sync with the signed-in account, or null if never. */
  lastSyncedAt: string | null;
  /** Changes on this device that aren't in the signed-in account's Drive. */
  unsyncedCount: number;
  /** Changes not in *any* account's Drive -- what removing local data would lose. */
  unsyncedSinceLastSync: number;
  activeCount: number;
  /** Result of the sync that just finished, for a confirmation message. */
  lastResult: SyncResult | null;
  pendingAccountSwitch: PendingAccountSwitch | null;
  syncNow: () => Promise<void>;
  confirmAccountSwitch: (mode: SyncMode) => Promise<void>;
  cancelAccountSwitch: () => void;
  dismissResult: () => void;
  /** Clears messages and prompts tied to the signed-in session (sign-out). */
  resetSession: () => void;
  /** Deletes every item from this device. Google Drive is not touched. */
  removeLocalData: () => Promise<void>;
}

export function useDriveSync(accountEmail: string | null): UseDriveSyncResult {
  const [status, setStatus] = useState<DriveSyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<LocalSyncState>(() => readLocalSyncState());
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [pendingAccountSwitch, setPendingAccountSwitch] = useState<PendingAccountSwitch | null>(null);
  // Guards against two syncs overlapping (e.g. the sign-in prompt's button
  // and the header button), which the disabled state alone can't fully
  // prevent between a tap and the next render.
  const inFlightRef = useRef(false);

  const isSyncedWithThisAccount = Boolean(
    accountEmail && syncState.account && isSameGoogleAccount(syncState.account, accountEmail),
  );

  const counts = useLiveQuery<LocalCounts>(async () => {
    const all = await db.items.toArray();
    const active = all.filter((item) => !item.deletedAt).length;
    const since = syncState.account ? syncState.lastSyncedAt : null;
    const unsyncedSinceLastSync = since ? all.filter((item) => item.updatedAt > since).length : active;
    return { active, unsyncedSinceLastSync };
  }, [syncState.account, syncState.lastSyncedAt]);

  const activeCount = counts?.active ?? 0;
  const unsyncedSinceLastSync = counts?.unsyncedSinceLastSync ?? 0;

  const runSyncFor = useCallback(async (email: string, mode: SyncMode) => {
    if (!GOOGLE_CLIENT_ID || inFlightRef.current) return;
    inFlightRef.current = true;
    setStatus("syncing");
    setError(null);
    setLastResult(null);
    setPendingAccountSwitch(null);
    try {
      const accessToken = await getDriveAccessToken(GOOGLE_CLIENT_ID, email);
      const result = await runSync(accessToken, email, mode);
      const next = { account: email, lastSyncedAt: result.syncedAt };
      writeLocalSyncState(next);
      setSyncState(next);
      setLastResult(result);
      setStatus("idle");
    } catch (err) {
      if (err instanceof GoogleAccessExpiredError) forgetCachedDriveAccessToken();
      setStatus("error");
      setError(err instanceof Error ? err.message : "Sync failed. Please try again.");
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!accountEmail) return;
    const previous = syncState.account;
    // Items last synced with a different account: ask before mixing them
    // into this account's Drive. Nothing to ask about if there are no
    // items (still loading counts as "maybe", so ask).
    if (previous && !isSameGoogleAccount(previous, accountEmail) && (counts === undefined || counts.active > 0)) {
      setError(null);
      setLastResult(null);
      setPendingAccountSwitch({ from: previous, to: accountEmail });
      return;
    }
    await runSyncFor(accountEmail, "merge");
  }, [accountEmail, syncState.account, counts, runSyncFor]);

  const confirmAccountSwitch = useCallback(
    async (mode: SyncMode) => {
      if (!accountEmail) return;
      await runSyncFor(accountEmail, mode);
    },
    [accountEmail, runSyncFor],
  );

  const cancelAccountSwitch = useCallback(() => setPendingAccountSwitch(null), []);
  const dismissResult = useCallback(() => setLastResult(null), []);

  const resetSession = useCallback(() => {
    setStatus("idle");
    setError(null);
    setLastResult(null);
    setPendingAccountSwitch(null);
  }, []);

  const removeLocalData = useCallback(async () => {
    await clearAllLocalData();
    setSyncState({ account: null, lastSyncedAt: null });
  }, []);

  return {
    status,
    error,
    lastSyncedAt: isSyncedWithThisAccount ? syncState.lastSyncedAt : null,
    unsyncedCount: isSyncedWithThisAccount ? unsyncedSinceLastSync : activeCount,
    unsyncedSinceLastSync,
    activeCount,
    lastResult,
    pendingAccountSwitch,
    syncNow,
    confirmAccountSwitch,
    cancelAccountSwitch,
    dismissResult,
    resetSession,
    removeLocalData,
  };
}
