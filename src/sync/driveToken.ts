import { loadGoogleIdentityScript, requestGoogleAccessToken } from "../auth/googleIdentity";

// "Sign in with Google" (useGoogleAuth) already requests these same scopes
// up front and primes this cache via primeDriveAccessToken, so in the
// common case this constant is only used to re-request a token once the
// cached one expires. It's also the fallback for using "Export to Google
// Sheet" without ever having signed in at all -- that path is independent
// by design and needs to be able to request Drive access entirely on its
// own. Both scopes are required: `drive.appdata` for the sync engine's
// hidden appDataFolder file, and `drive.file` for the Sheets export's
// visible file in the user's normal Drive -- appDataFolder access is its
// own distinct scope, not covered by drive.file.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata";

// Leaves a safety margin before the token's real expiry so a sync in
// progress doesn't get cut off by a token that expires a few seconds early.
const EXPIRY_SAFETY_MARGIN_MS = 60_000;

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

// Returns a Drive-scoped access token, reusing an in-memory cached one if
// still valid so repeated "Sync now" clicks in the same session don't each
// pop a consent window. Never persisted across reloads -- a fresh popup is
// expected again after a page reload, consistent with the app's lazy,
// in-memory-only approach to Google tokens (see useGoogleAuth).
//
// Loads the Google script itself when a new token is needed: after a page
// reload the stored profile still shows the user as signed in, but the
// script is only ever loaded lazily, so it may not be on the page yet --
// and the Sheets export can be used without signing in at all.
export async function getDriveAccessToken(clientId: string, loginHint?: string): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.accessToken;
  }

  await loadGoogleIdentityScript();
  const { accessToken, expiresIn } = await requestGoogleAccessToken(clientId, DRIVE_SCOPE, loginHint);
  cachedToken = { accessToken, expiresAt: Date.now() + expiresIn * 1000 - EXPIRY_SAFETY_MARGIN_MS };
  return accessToken;
}

// Lets a token obtained elsewhere (sign-in requests this scope combined
// with identity, see useGoogleAuth) populate this cache directly, so the
// first "Sync now" or "Export to Google Sheet" click right after signing in
// reuses it instead of prompting for consent a second time.
export function primeDriveAccessToken(accessToken: string, expiresIn: number): void {
  cachedToken = { accessToken, expiresAt: Date.now() + expiresIn * 1000 - EXPIRY_SAFETY_MARGIN_MS };
}

// Drops the cached Drive token so the next Drive-backed action (sync or
// Sheets export) requires a fresh consent instead of silently continuing to
// use access obtained before the user signed out, or one that turned out to
// belong to a different Google account than the signed-in one (see
// runSync). Not needed on token expiry, since an expired token is already
// handled by getDriveAccessToken re-requesting one.
export function forgetCachedDriveAccessToken(): void {
  cachedToken = null;
}
