import type { Item } from "../types/item";
import { isSameGoogleAccount } from "../auth/sameAccount";
import { googleApiError, googleAuthHeaders, googleFetchWithRetry } from "./googleFetch";
import { toItems } from "./validateItems";

const FILE_NAME = "item-serial-tracker-sync.json";
// The cached id is stored together with the account it belongs to, so a
// different account signing in on this device can never be pointed at
// another account's file id.
const FILE_ID_STORAGE_KEY = "item-serial-tracker:drive-sync-file";
// Earlier versions cached a bare id with no account; it's ignored and removed.
const LEGACY_FILE_ID_STORAGE_KEY = "item-serial-tracker:drive-file-id";
const BOUNDARY = "item-serial-tracker-sync-boundary";

// Thrown when the cached sync file no longer exists on Drive (e.g. the user
// deleted the app's hidden data). The sync engine recovers by looking the
// file up again, so the user never sees this.
export class SyncFileMissingError extends Error {
  constructor() {
    super("The sync file on Drive could not be found.");
    this.name = "SyncFileMissingError";
  }
}

// Returns the email of the Google account a Drive token belongs to. Used to
// confirm a sync or export is about to touch the Drive of the account shown
// as signed in -- Google's popup lets the user pick any account.
export async function fetchDriveAccountEmail(accessToken: string): Promise<string> {
  const response = await googleFetchWithRetry(
    "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)",
    { headers: googleAuthHeaders(accessToken) },
  );
  if (!response.ok) {
    throw await googleApiError(response, "Could not check which Google account Drive is using");
  }
  const data = await response.json();
  const email = data.user?.emailAddress;
  if (typeof email !== "string") {
    throw new Error("Google Drive did not report which account it is using.");
  }
  return email;
}

// Oldest first: if two devices ever raced to create the file on their very
// first sync, every device still settles on the same (original) file.
async function findSyncFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}` +
      "&orderBy=createdTime&pageSize=1&fields=files(id)",
    { headers: googleAuthHeaders(accessToken) },
  );
  if (!response.ok) {
    throw await googleApiError(response, "Could not look up the sync file on Drive");
  }
  const data = await response.json();
  const fileId = data.files?.[0]?.id;
  return typeof fileId === "string" ? fileId : null;
}

// Creates the file empty; the first sync then fills it through the normal
// download -> merge -> upload path, so there's only one way data gets in.
async function createSyncFile(accessToken: string): Promise<string> {
  const metadata = { name: FILE_NAME, parents: ["appDataFolder"] };
  const body =
    `--${BOUNDARY}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${JSON.stringify(metadata)}\r\n` +
    `--${BOUNDARY}\r\n` +
    "Content-Type: application/json\r\n\r\n" +
    "[]\r\n" +
    `--${BOUNDARY}--`;

  const response = await googleFetchWithRetry(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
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
    throw await googleApiError(response, "Could not create the sync file on Drive");
  }
  const data = await response.json();
  if (typeof data.id !== "string") {
    throw new Error("Google Drive did not return an id for the new sync file.");
  }
  return data.id;
}

function readCachedFileId(email: string): string | null {
  localStorage.removeItem(LEGACY_FILE_ID_STORAGE_KEY);
  try {
    const raw = localStorage.getItem(FILE_ID_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.email !== "string" || typeof parsed?.fileId !== "string") return null;
    return isSameGoogleAccount(parsed.email, email) ? parsed.fileId : null;
  } catch {
    return null;
  }
}

export function forgetCachedSyncFileId(): void {
  localStorage.removeItem(FILE_ID_STORAGE_KEY);
  localStorage.removeItem(LEGACY_FILE_ID_STORAGE_KEY);
}

// Finds `email`'s single sync file (a hidden JSON file in the app's Drive
// appDataFolder, invisible in the normal Drive UI), creating it the very
// first time. The id is cached locally so most syncs skip the search.
export async function findOrCreateSyncFileId(accessToken: string, email: string): Promise<string> {
  const cached = readCachedFileId(email);
  if (cached) return cached;

  const fileId = (await findSyncFileId(accessToken)) ?? (await createSyncFile(accessToken));
  localStorage.setItem(FILE_ID_STORAGE_KEY, JSON.stringify({ email, fileId }));
  return fileId;
}

// Downloads and parses the sync file's current contents. An empty file is
// "no items yet"; malformed entries are dropped (see toItems).
export async function downloadSyncFile(accessToken: string, fileId: string): Promise<Item[]> {
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: googleAuthHeaders(accessToken) },
  );
  if (response.status === 404) {
    forgetCachedSyncFileId();
    throw new SyncFileMissingError();
  }
  if (!response.ok) {
    throw await googleApiError(response, "Could not download data from Drive");
  }
  const text = await response.text();
  if (!text.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("The sync file on Drive is damaged (not valid JSON), so nothing was changed.");
  }
  return toItems(parsed);
}

// Overwrites the sync file's entire contents with `items`. A full replace
// rather than a partial patch -- simple and safe at this app's data size,
// since the merge already happened before this is called.
export async function uploadSyncFile(accessToken: string, fileId: string, items: Item[]): Promise<void> {
  const response = await googleFetchWithRetry(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,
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
    throw new SyncFileMissingError();
  }
  if (!response.ok) {
    throw await googleApiError(response, "Could not upload data to Drive");
  }
}
