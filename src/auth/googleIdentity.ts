interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  scope: string;
  token_type: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClientError {
  type: string;
  message?: string;
}

interface GoogleTokenClientConfig {
  client_id: string;
  scope: string;
  login_hint?: string;
  prompt?: string;
  callback: (response: GoogleTokenResponse) => void;
  error_callback?: (error: GoogleTokenClientError) => void;
}

interface GoogleTokenClient {
  requestAccessToken: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: GoogleTokenClientConfig) => GoogleTokenClient;
        };
      };
    };
  }
}

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptLoadPromise: Promise<void> | null = null;

// Injects the Google Identity Services script on first use only -- never on
// app boot -- so the app makes zero network calls to Google unless the user
// actually starts a sign-in. Safe to call repeatedly/concurrently: the
// in-flight promise is reused rather than injecting the script twice.
export function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null; // allow a retry on the next sign-in attempt
      reject(new Error("Could not load Google Sign-In. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export interface GoogleAccessToken {
  accessToken: string;
  /** Seconds until this token expires, as reported by Google. */
  expiresIn: number;
}

// Opens Google's OAuth consent popup and resolves with an access token
// scoped to `scope`. Deliberately uses the popup-based token-client flow
// (rather than One Tap / a Google-rendered button) because it's the
// mechanism Google explicitly supports being triggered from an arbitrary
// button's click handler -- reliable and consistent with the app's own
// button styling. Rejects (never throws synchronously) on cancellation,
// consent denial, or popup failure, so callers can show a normal error
// state instead of an unhandled exception.
//
export interface GoogleAccessTokenOptions {
  /**
   * An email that pre-selects that Google account in the popup, so a user
   * already signed in to this app isn't steered towards a different one.
   */
  loginHint?: string;
  /**
   * Skip Google's account chooser. Only for an account the user already
   * picked and granted access to (i.e. signed in to this app with): Google
   * then completes the popup on its own, showing a consent screen only if
   * access was revoked or a scope is missing. Without it Google's default
   * ("select_account") asks the user to pick an account every time.
   */
  skipAccountChooser?: boolean;
}

export function requestGoogleAccessToken(
  clientId: string,
  scope: string,
  { loginHint, skipAccountChooser = false }: GoogleAccessTokenOptions = {},
): Promise<GoogleAccessToken> {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error("Google Sign-In has not finished loading yet."));
      return;
    }

    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope,
      ...(loginHint ? { login_hint: loginHint } : {}),
      // "" = prompt only if this account hasn't granted access yet.
      ...(skipAccountChooser ? { prompt: "" } : {}),
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        resolve({ accessToken: response.access_token, expiresIn: response.expires_in });
      },
      error_callback: (error) => {
        // When the Google script had to be downloaded first (e.g. the first
        // sync after a page reload), the browser may no longer treat the
        // popup as user-initiated and block it. By the second tap the script
        // is already loaded, so the popup opens immediately -- say so.
        if (error.type === "popup_failed_to_open") {
          reject(new Error("The Google sign-in window was blocked. Tap the button again to continue."));
          return;
        }
        reject(new Error(error.message || "Google sign-in was cancelled."));
      },
    });

    client.requestAccessToken();
  });
}
