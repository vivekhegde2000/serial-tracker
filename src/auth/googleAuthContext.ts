import { createContext, useContext } from "react";
import type { UseGoogleAuthResult } from "./useGoogleAuth";

export const GoogleAuthContext = createContext<UseGoogleAuthResult | null>(null);

// The one shared Google sign-in state (see GoogleAuthProvider). Every
// consumer sees the same profile, so signing in from the header is
// immediately known to the Sheets export, and vice versa for sign-out.
export function useGoogleAccount(): UseGoogleAuthResult {
  const value = useContext(GoogleAuthContext);
  if (!value) throw new Error("useGoogleAccount must be used inside GoogleAuthProvider.");
  return value;
}
