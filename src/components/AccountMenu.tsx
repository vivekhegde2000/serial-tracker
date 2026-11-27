import { useState } from "react";
import { isGoogleAuthConfigured, useGoogleAuth } from "../auth/useGoogleAuth";
import { forgetCachedDriveAccessToken } from "../sync/driveToken";
import { useDriveSync } from "../sync/useDriveSync";
import { formatDateTime } from "../utils/date";
import { GoogleIcon, LogOutIcon, RefreshIcon } from "./icons";

// Renders nothing when no Google OAuth client ID is configured, so forks/
// deployments of this app without their own Google Cloud project behave
// exactly as if this feature didn't exist. The presence check happens in
// this wrapper (not inside AccountMenuContent) so useGoogleAuth() -- and
// every hook it calls -- is only ever invoked when the feature is on.
export function AccountMenu() {
  if (!isGoogleAuthConfigured) return null;
  return <AccountMenuContent />;
}

function AccountMenuContent() {
  const { profile, status, error, signIn, signOut } = useGoogleAuth();
  const {
    status: syncStatus,
    error: syncError,
    lastSyncedAt,
    pendingAccountSwitch,
    syncNow,
    confirmAccountSwitch,
    cancelAccountSwitch,
    clearSyncSession,
  } = useDriveSync(profile?.email ?? null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  function handleSignOut() {
    signOut();
    forgetCachedDriveAccessToken();
    clearSyncSession();
  }

  if (profile) {
    const initials = (profile.name.trim().charAt(0) || profile.email.charAt(0)).toUpperCase();
    const syncLabel = syncStatus === "syncing" ? "Syncing…" : "Sync now";
    return (
      <div className="account-signed-in">
        <div className="account-row">
          {profile.picture && !avatarFailed ? (
            <img
              src={profile.picture}
              alt=""
              referrerPolicy="no-referrer"
              className="account-avatar"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <span className="account-avatar account-avatar-fallback" aria-hidden="true">
              {initials}
            </span>
          )}
          <span className="account-info">
            <span className="account-name" title={`${profile.name} · ${profile.email}`}>
              {profile.name}
            </span>
            <span className="sync-status text-muted">
              {lastSyncedAt ? `Synced ${formatDateTime(lastSyncedAt)}` : "Not synced yet"}
            </span>
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={syncNow}
            disabled={syncStatus === "syncing"}
            aria-label={syncLabel}
            title={syncLabel}
          >
            <RefreshIcon width={16} height={16} className={syncStatus === "syncing" ? "spin" : undefined} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOutIcon width={16} height={16} />
          </button>
        </div>

        {pendingAccountSwitch && (
          <div className="account-switch-confirm" role="alert">
            <p>
              This device&apos;s items were last synced with <strong>{pendingAccountSwitch.from}</strong>.
              Syncing now will merge them into <strong>{pendingAccountSwitch.to}</strong>&apos;s Drive.
            </p>
            <div className="account-switch-actions">
              <button type="button" onClick={confirmAccountSwitch}>
                Merge and sync
              </button>
              <button type="button" className="secondary" onClick={cancelAccountSwitch}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <p className="account-error" role="alert">
            {syncError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="account-signin">
      <button
        type="button"
        className="secondary google-signin-button"
        onClick={signIn}
        disabled={status === "signing-in"}
      >
        <GoogleIcon />
        {status === "signing-in" ? "Signing in…" : "Sign in with Google"}
      </button>
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
