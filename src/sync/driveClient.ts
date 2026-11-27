import type { Item } from "../types/item";
import { googleAuthHeaders, googleFetchWithRetry } from "./googleFetch";

const FILE_NAME = "item-serial-tracker-sync.json";
const FILE_ID_STORAGE_KEY = "item-serial-tracker:drive-file-id";
const BOUNDARY = "item-serial-tracker-sync-boundary";

// Returns the email of the Google account a Drive token belongs to. Used to
// confirm a sync is about to touch the Drive of the account shown as signed
// in -- after a reload, Google's popup lets the user pick any account.
export async function fetchDriveAccountEmail(accessToken: string): Promise<string> {
  const response = await googleFetchWithRetry(
    "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)",
    { headers: googleAuthHeaders(accessToken) },
  );
  if (!response.ok) {
    throw new Error(`Could not check which Google account Drive is using (${response.status}).`);
  }
  const data = await response.json();
  const email = data.user?.emailAddress;
  if (typeof email !== "string") {
    throw new Error("Google Drive did not report which account it is using.");
  }
  return email;
}

async function findSyncFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id)`,
    { headers: googleAuthHeaders(accessToken) },
  );
  if (!response.ok) {
    throw new Error(`Could not look up the sync file on Drive (${response.status}).`);
  }
  const data = await response.json();
  const fileId = data.files?.[0]?.id;
  return typeof fileId === "string" ? fileId : null;
}

async function createSyncFile(accessToken: string, items: Item[]): Promise<string> {
  const metadata = { name: FILE_NAME, parents: ["appDataFolder"] };
  const body =
    `--${BOUNDARY}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${JSON.stringify(metadata)}\r\n` +
    `--${BOUNDARY}\r\n` +
    "Content-Type: application/json\r\n\r\n" +
    `${JSON.stringify(items)}\r\n` +
    `--${BOUNDARY}--`;

  const response = await googleFetchWithRetry(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
    {
      method: "POST",
      headers: {
        ...googleAuthHeaders(accessToken),
        "Content-Type": `multipart/related; boundary=${BOUNDARY}`,
      },
      body,
    },
  );
  if (!response.ok) {
    throw new Error(`Could not create the sync file on Drive (${response.status}).`);
  }
  const data = await response.json();
  return data.id as string;
}

export function forgetCachedSyncFileId(): void {
  localStorage.removeItem(FILE_ID_STORAGE_KEY);
}

// Finds this account's single sync file (a hidden JSON file in the app's
// Drive appDataFolder, invisible in the normal Drive UI), creating it --
// seeded with `itemsIfCreating` -- the very first time. The id is cached
// locally so most syncs skip the search entirely; downloadSyncFile and
// uploadSyncFile clear the cache on a 404 so a stale id (e.g. after
// clearing browser storage, or the file being removed) self-heals on the
// next sync rather than failing forever.
export async function findOrCreateSyncFileId(accessToken: string, itemsIfCreating: Item[]): Promise<string> {
  const cached = localStorage.getItem(FILE_ID_STORAGE_KEY);
  if (cached) return cached;

  const found = await findSyncFileId(accessToken);
  const fileId = found ?? (await createSyncFile(accessToken, itemsIfCreating));
  localStorage.setItem(FILE_ID_STORAGE_KEY, fileId);
  return fileId;
}

// Downloads and parses the sync file's current contents. An empty or
// freshly-created file is treated as "no items yet" rather than an error.
export async function downloadSyncFile(accessToken: string, fileId: string): Promise<Item[]> {
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: googleAuthHeaders(accessToken) },
  );
  if (response.status === 404) {
    forgetCachedSyncFileId();
    throw new Error("The sync file on Drive could not be found. Please try syncing again.");
  }
  if (!response.ok) {
    throw new Error(`Could not download data from Drive (${response.status}).`);
  }
  const text = await response.text();
  if (!text.trim()) return [];
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    throw new Error("The sync file on Drive is not valid JSON.");
  }
}

// Overwrites the sync file's entire contents with `items`. A full replace
// rather than a partial patch -- simple and safe at this app's data size
// (a JSON array of item records is at most a few hundred KB), since the
// merge already happened in memory before this is called.
export async function uploadSyncFile(accessToken: string, fileId: string, items: Item[]): Promise<void> {
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    {
      method: "PATCH",
      headers: {
        ...googleAuthHeaders(accessToken),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(items),
    },
  );
  if (response.status === 404) {
    forgetCachedSyncFileId();
    throw new Error("The sync file on Drive could not be found. Please try syncing again.");
  }
  if (!response.ok) {
    throw new Error(`Could not upload data to Drive (${response.status}).`);
  }
}
