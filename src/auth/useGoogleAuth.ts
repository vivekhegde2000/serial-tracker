import { useCallback, useRef, useState } from "react";
import { loadGoogleIdentityScript, requestGoogleAccessToken } from "./googleIdentity";
import {
  clearStoredGoogleProfile,
  fetchGoogleUserInfo,
  readStoredGoogleProfile,
  writeStoredGoogleProfile,
} from "./googleProfile";
import type { GoogleProfile } from "./googleProfile";
import { primeDriveAccessToken } from "../sync/driveToken";

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
export const isGoogleAuthConfigured = Boolean(GOOGLE_CLIENT_ID);

// Requests identity AND Drive access together, in one popup. In this app
// there's no other reason to sign in except to enable sync/export, so
// asking for Drive separately only added a redundant second consent prompt.
// The resulting token is used both to fetch the profile below and (via
// primeDriveAccessToken) as the cached Drive token, so the first Sync or
// Export right after signing in doesn't prompt again.
const SIGN_IN_SCOPE =
  "openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata";

export type GoogleAuthStatus = "signed-out" | "signing-in" | "signed-in";

export interface UseGoogleAuthResult {
  profile: GoogleProfile | null;
  status: GoogleAuthStatus;
  error: string | null;
  /** Resolves with the new profile, or null if sign-in failed or was cancelled. */
  signIn: () => Promise<GoogleProfile | null>;
  signOut: () => void;
}

// Use through GoogleAuthProvider / useGoogleAccount, so every component
// shares one sign-in state instead of each holding its own copy.
export function useGoogleAuth(): UseGoogleAuthResult {
  const [profile, setProfile] = useState<GoogleProfile | null>(() => readStoredGoogleProfile());
  const [status, setStatus] = useState<GoogleAuthStatus>(() => (profile ? "signed-in" : "signed-out"));
  const [error, setError] = useState<string | null>(null);

  // Lets a failed sign-in attempt fall back to the correct prior state
  // (still signed-in vs. signed-out) without `signIn` needing to depend on
  // `profile`, keeping its identity stable across renders.
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const signIn = useCallback(async (): Promise<GoogleProfile | null> => {
    if (!GOOGLE_CLIENT_ID) return null;
    setStatus("signing-in");
    setError(null);
    try {
      await loadGoogleIdentityScript();
      const { accessToken, expiresIn } = await requestGoogleAccessToken(GOOGLE_CLIENT_ID, SIGN_IN_SCOPE);
      const nextProfile = await fetchGoogleUserInfo(accessToken);
      writeStoredGoogleProfile(nextProfile);
      primeDriveAccessToken(accessToken, expiresIn, nextProfile.email);
      setProfile(nextProfile);
      setStatus("signed-in");
      return nextProfile;
    } catch (err) {
      setStatus(profileRef.current ? "signed-in" : "signed-out");
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
      return null;
    }
  }, []);

  const signOut = useCallback(() => {
    clearStoredGoogleProfile();
    setProfile(null);
    setStatus("signed-out");
    setError(null);
  }, []);

  return { profile, status, error, signIn, signOut };
}
