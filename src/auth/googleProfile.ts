export interface GoogleProfile {
  email: string;
  name: string;
  picture?: string;
}

const USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";
const STORAGE_KEY = "item-serial-tracker:google-profile";

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleProfile> {
  const response = await fetch(USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Could not fetch your Google profile (${response.status}).`);
  }

  const data = await response.json();
  if (typeof data.email !== "string") {
    throw new Error("Google did not return an account email.");
  }

  return {
    email: data.email,
    name: typeof data.name === "string" && data.name ? data.name : data.email,
    picture: typeof data.picture === "string" ? data.picture : undefined,
  };
}

// Only the non-sensitive profile (name/email/avatar) is ever persisted --
// never the access token -- purely so the header can show "Signed in as
// ..." on the next visit without a network round trip. A later sync
// feature re-authenticates on demand rather than relying on this cache.
export function readStoredGoogleProfile(): GoogleProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.email !== "string" || typeof parsed?.name !== "string") return null;
    return parsed as GoogleProfile;
  } catch {
    return null;
  }
}

export function writeStoredGoogleProfile(profile: GoogleProfile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function clearStoredGoogleProfile(): void {
  localStorage.removeItem(STORAGE_KEY);
}
