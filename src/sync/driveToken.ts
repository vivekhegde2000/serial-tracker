import { loadGoogleIdentityScript, requestGoogleAccessToken } from "../auth/googleIdentity";
import { isSameGoogleAccount } from "../auth/sameAccount";
import { fetchDriveAccountEmail } from "./driveClient";

// "Sign in with Google" (useGoogleAuth) already requests these same scopes
// up front and primes this cache via primeDriveAccessToken, so in the
// common case this constant is only used to re-request a token once the
// cached one expires (or after a page reload). It's also what "Export to
// Google Sheet" uses without ever having signed in. Both scopes are
// required: `drive.appdata` for the sync engine's hidden appDataFolder
// file, and `drive.file` for the exported spreadsheet (the Sheets API
// accepts `drive.file` for files the app creates).
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata";

// Leaves a safety margin before the token's real expiry so a sync in
// progress doesn't get cut off by a token that expires a few seconds early.
const EXPIRY_SAFETY_MARGIN_MS = 60_000;

interface CachedToken {
  accessToken: string;
  expiresAt: number;
  /** Account the token belongs to, once known. */
  email: string | null;
}

let cachedToken: CachedToken | null = null;

export class GoogleAccountMismatchError extends Error {
  constructor(actual: string, expected: string) {
    super(
      `Google gave access to ${actual}, but you're signed in here as ${expected}. ` +
        `Try again and pick ${expected}, or sign out and sign in with ${actual}.`,
    );
    this.name = "GoogleAccountMismatchError";
  }
}

function cache(accessToken: string, expiresIn: number, email: string | null): void {
  cachedToken = { accessToken, expiresAt: Date.now() + expiresIn * 1000 - EXPIRY_SAFETY_MARGIN_MS, email };
}

// Returns a Drive-scoped access token, reusing an in-memory cached one if
// still valid so repeated taps in the same session don't each pop a consent
// window. Never persisted -- after a page reload or once it expires (~1h) a
// new one is requested; for a signed-in account that popup closes by itself.
//
// With `expectedEmail` (the account shown as signed in), the token is
// guaranteed to belong to that account: the popup is pre-pointed at it, and
// the account Google actually granted is checked before the token is used
// or cached, so data never goes to an account the user didn't mean.
//
// Nothing here may make a network request *before* the popup opens:
// browsers only allow a popup shortly after the user's tap.
export async function getDriveAccessToken(clientId: string, expectedEmail?: string | null): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    if (!expectedEmail) return cachedToken.accessToken;
    if (cachedToken.email && isSameGoogleAccount(cachedToken.email, expectedEmail)) {
      return cachedToken.accessToken;
    }
    if (!cachedToken.email) {
      const email = await fetchDriveAccountEmail(cachedToken.accessToken);
      if (isSameGoogleAccount(email, expectedEmail)) {
        cachedToken.email = email;
        return cachedToken.accessToken;
      }
    }
    // Cached token is for another account: don't use it for this one.
    cachedToken = null;
  }

  await loadGoogleIdentityScript();
  // When signed in, the user already chose this account (and granted these
  // scopes) at sign-in, so renewing the token shouldn't make them choose it
  // again: Google completes the popup by itself for that account.
  const { accessToken, expiresIn } = await requestGoogleAccessToken(
    clientId,
    DRIVE_SCOPE,
    expectedEmail ? { loginHint: expectedEmail, skipAccountChooser: true } : {},
  );

  if (!expectedEmail) {
    cache(accessToken, expiresIn, null);
    return accessToken;
  }

  const email = await fetchDriveAccountEmail(accessToken);
  if (!isSameGoogleAccount(email, expectedEmail)) {
    throw new GoogleAccountMismatchError(email, expectedEmail);
  }
  cache(accessToken, expiresIn, email);
  return accessToken;
}

// Lets the token obtained at sign-in (which requests these scopes together
// with identity, see useGoogleAuth) populate this cache directly, so the
// first Sync or Export right after signing in doesn't prompt again.
export function primeDriveAccessToken(accessToken: string, expiresIn: number, email: string): void {
  cache(accessToken, expiresIn, email);
}

// Drops the cached token so the next Google action asks again: on sign-out,
// and when Google reports the token as expired or revoked.
export function forgetCachedDriveAccessToken(): void {
  cachedToken = null;
}
