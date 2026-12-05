import { db } from "../db/db";
import type { Item } from "../types/item";
import { mergeItems } from "./merge";
import { scrubTombstones } from "./tombstone";
import {
  SyncFileMissingError,
  downloadSyncFile,
  findOrCreateSyncFileId,
  uploadSyncFile,
} from "./driveClient";

/**
 * merge: combine this device's items with the account's Drive copy (normal sync).
 * replace-local: discard this device's items and load the account's Drive copy
 * instead (used when a different account takes over this device).
 */
export type SyncMode = "merge" | "replace-local";

export interface SyncResult {
  /** Active (not deleted) items now on this device and in Drive. */
  itemCount: number;
  /**
   * When this sync started. Every local change made before this moment is
   * now in Drive; anything with a later `updatedAt` may not be, and counts
   * as "not synced yet".
   */
  syncedAt: string;
}

async function downloadWithRecovery(accessToken: string, email: string): Promise<{ fileId: string; remote: Item[] }> {
  let fileId = await findOrCreateSyncFileId(accessToken, email);
  try {
    return { fileId, remote: await downloadSyncFile(accessToken, fileId) };
  } catch (err) {
    if (!(err instanceof SyncFileMissingError)) throw err;
    // The cached id was stale (file deleted from Drive); look it up afresh.
    fileId = await findOrCreateSyncFileId(accessToken, email);
    return { fileId, remote: await downloadSyncFile(accessToken, fileId) };
  }
}

// Runs one sync cycle against `email`'s Drive (the caller has already made
// sure `accessToken` belongs to that account): download the Drive copy,
// merge it with this device's items (last-write-wins per item, see
// mergeItems), save the result locally, then upload it so both match.
//
// Works on the raw `items` table, tombstones included -- propagating
// deletions to other devices is the point.
//
// The local read, merge and write happen inside one database transaction,
// *after* the download. Edits saved while the download was in flight are
// therefore part of the merge instead of being overwritten by a stale
// snapshot, and an edit can't slip in between the read and the write.
// Edits made after the transaction (during the upload) stay local with a
// newer `updatedAt` and go up on the next sync.
export async function runSync(accessToken: string, email: string, mode: SyncMode = "merge"): Promise<SyncResult> {
  const syncedAt = new Date().toISOString();
  const { fileId, remote } = await downloadWithRecovery(accessToken, email);

  const merged = await db.transaction("rw", db.items, async () => {
    const local = mode === "replace-local" ? [] : await db.items.toArray();
    const result = scrubTombstones(mergeItems(local, remote));
    if (mode === "replace-local") await db.items.clear();
    await db.items.bulkPut(result);
    return result;
  });

  try {
    await uploadSyncFile(accessToken, fileId, merged);
  } catch (err) {
    if (!(err instanceof SyncFileMissingError)) throw err;
    // Deleted from Drive mid-sync: recreate it and upload there instead.
    const newFileId = await findOrCreateSyncFileId(accessToken, email);
    await uploadSyncFile(accessToken, newFileId, merged);
  }

  return { itemCount: merged.filter((item) => !item.deletedAt).length, syncedAt };
}
