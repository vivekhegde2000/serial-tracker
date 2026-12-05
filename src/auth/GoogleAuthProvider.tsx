import { useEffect } from "react";
import type { ReactNode } from "react";
import { GoogleAuthContext } from "./googleAuthContext";
import { loadGoogleIdentityScript } from "./googleIdentity";
import { isGoogleAuthConfigured, useGoogleAuth } from "./useGoogleAuth";

// After a page reload the user still shows as signed in, but Google's
// sign-in script isn't on the page. Downloading it only when Sync is tapped
// delays the popup past the browser's "this was a user tap" window, so the
// popup gets blocked and the user has to tap twice. For users who have
// signed in (and so have already chosen to use Google features), the script
// is fetched in the background once the app is idle, so the first tap
// works. Users who never sign in still cause no requests to Google.
function usePreloadGoogleScript(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !navigator.onLine) return;
    const load = () => {
      loadGoogleIdentityScript().catch(() => {
        // Ignored: the next tap retries the download and reports any error.
      });
    };
    // requestIdleCallback is missing in older Safari.
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(load, { timeout: 5000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(load, 1500);
    return () => clearTimeout(timer);
  }, [enabled]);
}

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  const auth = useGoogleAuth();
  usePreloadGoogleScript(isGoogleAuthConfigured && auth.profile !== null);
  return <GoogleAuthContext.Provider value={auth}>{children}</GoogleAuthContext.Provider>;
}
