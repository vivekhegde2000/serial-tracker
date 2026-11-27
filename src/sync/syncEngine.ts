import { db } from "../db/db";
import { mergeItems } from "./merge";
import { downloadSyncFile, fetchDriveAccountEmail, findOrCreateSyncFileId, uploadSyncFile } from "./driveClient";
import { forgetCachedDriveAccessToken } from "./driveToken";

export interface SyncResult {
  itemCount: number;
}

export function isSameGoogleAccount(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// Runs one manual sync cycle: pull this account's Drive copy, merge it with
// this device's local copy (last-write-wins per item, via mergeItems),
// write the merged result back locally, then push it back to Drive so both
// stay reconciled.
//
// Reads/writes the raw `items` table directly (not through useItems, which
// filters out soft-deleted rows for the UI) -- sync needs every row,
// tombstones included, since propagating deletions to other devices is the
// whole point.
//
// Refuses to touch Drive at all if the token belongs to a different Google
// account than `expectedEmail` (the account shown as signed in), so this
// device's items never get merged into an account the user didn't mean.
export async function runSync(accessToken: string, expectedEmail: string): Promise<SyncResult> {
  const driveEmail = await fetchDriveAccountEmail(accessToken);
  if (!isSameGoogleAccount(driveEmail, expectedEmail)) {
    // Drop the mismatched token so the next attempt prompts again.
    forgetCachedDriveAccessToken();
    throw new Error(
      `Google gave access to ${driveEmail}, but you're signed in here as ${expectedEmail}. ` +
        `Sync again and pick ${expectedEmail}, or sign out and sign in with ${driveEmail}.`,
    );
  }

  const localItems = await db.items.toArray();

  const fileId = await findOrCreateSyncFileId(accessToken, localItems);
  const remoteItems = await downloadSyncFile(accessToken, fileId);
  const merged = mergeItems(localItems, remoteItems);

  await db.transaction("rw", db.items, () => db.items.bulkPut(merged));
  await uploadSyncFile(accessToken, fileId, merged);

  return { itemCount: merged.length };
}
