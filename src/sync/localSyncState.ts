import { db } from "../db/db";
import { forgetCachedSyncFileId } from "./driveClient";

// Both values describe this device's *local data* -- which Google account
// it was last synced with, and when -- not the sign-in session. They
// deliberately survive sign-out: that's how "Synced 10:42 AM" is still
// right after signing back in, how unsynced changes are counted, and how a
// different account signing in later is detected before its Drive gets
// this device's items.
const LAST_SYNCED_STORAGE_KEY = "item-serial-tracker:last-synced-at";
const SYNCED_ACCOUNT_STORAGE_KEY = "item-serial-tracker:synced-account";

export interface LocalSyncState {
  /** Google account this device's items were last synced with. */
  account: string | null;
  /** Start time of that last successful sync (see SyncResult.syncedAt). */
  lastSyncedAt: string | null;
}

export function readLocalSyncState(): LocalSyncState {
  return {
    account: localStorage.getItem(SYNCED_ACCOUNT_STORAGE_KEY),
    lastSyncedAt: localStorage.getItem(LAST_SYNCED_STORAGE_KEY),
  };
}

export function writeLocalSyncState(state: { account: string; lastSyncedAt: string }): void {
  localStorage.setItem(SYNCED_ACCOUNT_STORAGE_KEY, state.account);
  localStorage.setItem(LAST_SYNCED_STORAGE_KEY, state.lastSyncedAt);
}

// Removes every item from this device (tombstones included) and forgets
// which account it was synced with, leaving the device as if the app had
// just been installed. Google Drive is not touched.
export async function clearAllLocalData(): Promise<void> {
  await db.items.clear();
  localStorage.removeItem(SYNCED_ACCOUNT_STORAGE_KEY);
  localStorage.removeItem(LAST_SYNCED_STORAGE_KEY);
  forgetCachedSyncFileId();
}
