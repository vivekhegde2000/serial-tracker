import { useEffect, useState } from "react";
import { isGoogleAuthConfigured } from "../auth/useGoogleAuth";
import { useGoogleAccount } from "../auth/googleAuthContext";
import type { GoogleProfile } from "../auth/googleProfile";
import { useIsMobile } from "../hooks/useMediaQuery";
import { forgetCachedDriveAccessToken } from "../sync/driveToken";
import { useSync } from "../sync/syncContext";
import { hasPendingChanges, syncStatusText } from "../sync/syncStatus";
import { formatDateTime } from "../utils/date";
import { Dialog } from "./Dialog";
import { SignOutDialog } from "./SyncDialogs";
import { useToast } from "./toastContext";
import { GoogleIcon, LogOutIcon, RefreshIcon } from "./icons";

// Renders nothing when no Google OAuth client ID is configured, so forks/
// deployments without their own Google Cloud project behave exactly as if
// this feature didn't exist.
export function AccountMenu() {
  if (!isGoogleAuthConfigured) return null;
  return <AccountMenuContent />;
}

function Avatar({ profile }: { profile: GoogleProfile }) {
  const [failed, setFailed] = useState(false);
  const initials = (profile.name.trim().charAt(0) || profile.email.charAt(0)).toUpperCase();
  if (profile.picture && !failed) {
    return (
      <img
        src={profile.picture}
        alt=""
        referrerPolicy="no-referrer"
        className="account-avatar"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="account-avatar account-avatar-fallback" aria-hidden="true">
      {initials}
    </span>
  );
}

function AccountMenuContent() {
  const { profile, status, error: signInError, signIn, signOut } = useGoogleAccount();
  const sync = useSync();
  const { showToast } = useToast();
  const isMobile = useIsMobile();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  // Shown as a toast so the compact mobile header doesn't jump around.
  useEffect(() => {
    if (signInError) showToast({ tone: "error", message: signInError });
  }, [signInError, showToast]);

  async function handleSignIn() {
    const signedIn = await signIn();
    if (!signedIn) return;
    showToast({
      tone: "info",
      message:
        "Signed in. Sync backs up this device's items to a private folder in your Google Drive and brings in " +
        "items from your other devices. It only runs when you tap Sync.",
      action: { label: "Sync now", onClick: sync.syncNow },
      duration: 15000,
    });
  }

  async function handleSignOut(removeLocalData: boolean) {
    if (removeLocalData) await sync.removeLocalData();
    signOut();
    forgetCachedDriveAccessToken();
    sync.resetSession();
    setSignOutOpen(false);
  }

  function openSignOut() {
    setSheetOpen(false);
    setSignOutOpen(true);
  }

  if (!profile) {
    return (
      <div className="account-signin">
        <button
          type="button"
          className="secondary google-signin-button"
          onClick={() => void handleSignIn()}
          disabled={status === "signing-in"}
        >
          <GoogleIcon />
          {status === "signing-in" ? (
            "Signing in…"
          ) : (
            <span>
              Sign in<span className="hide-on-mobile"> with Google</span>
            </span>
          )}
        </button>
      </div>
    );
  }

  const syncing = sync.status === "syncing";
  const statusText = syncStatusText(sync);
  const statusClass = hasPendingChanges(sync) ? "sync-status sync-status-pending" : "sync-status text-muted";
  const statusTitle = sync.lastSyncedAt
    ? `Last synced with Google Drive: ${formatDateTime(sync.lastSyncedAt)}`
    : "This device hasn't been synced with this Google account yet";

  const signOutDialog = signOutOpen && (
    <SignOutDialog
      unsyncedCount={sync.unsyncedCount}
      unsyncedSinceLastSync={sync.unsyncedSinceLastSync}
      hasLocalItems={sync.activeCount > 0}
      syncing={syncing}
      onConfirm={handleSignOut}
      onCancel={() => setSignOutOpen(false)}
    />
  );

  // Phones: just the avatar in the header (Sync lives in the bottom bar);
  // tapping it opens an account sheet with the details and actions.
  if (isMobile) {
    return (
      <>
        <button
          type="button"
          className="account-avatar-button"
          onClick={() => setSheetOpen(true)}
          aria-label={`Google account: ${profile.name}. ${statusText}`}
        >
          <Avatar profile={profile} />
          {hasPendingChanges(sync) && <span className="status-dot" aria-hidden="true" />}
        </button>

        {sheetOpen && (
          <Dialog
            title="Google account"
            onClose={() => setSheetOpen(false)}
            footer={
              <div className="dialog-actions">
                <button type="button" className="secondary" onClick={openSignOut}>
                  <LogOutIcon width={16} height={16} />
                  Sign out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    void sync.syncNow();
                  }}
                  disabled={syncing}
                >
                  <RefreshIcon width={16} height={16} className={syncing ? "spin" : undefined} />
                  {syncing ? "Syncing…" : "Sync now"}
                </button>
              </div>
            }
          >
            <div className="dialog-stack">
              <div className="account-sheet-profile">
                <Avatar profile={profile} />
                <span className="account-info">
                  <span className="account-name">{profile.name}</span>
                  <span className="account-email text-muted">{profile.email}</span>
                </span>
              </div>
              <p className={statusClass} title={statusTitle}>
                {statusText}
                {sync.lastSyncedAt && ` · last synced ${formatDateTime(sync.lastSyncedAt)}`}
              </p>
              <p className="text-muted account-sheet-help">
                Sync backs up this device&apos;s items to a private folder in your Google Drive and brings in items
                from your other devices signed in to this account. It only runs when you tap Sync.
              </p>
            </div>
          </Dialog>
        )}
        {signOutDialog}
      </>
    );
  }

  return (
    <div className="account-signed-in">
      <div className="account-row">
        <Avatar profile={profile} />
        <span className="account-info">
          <span className="account-name" title={`${profile.name} · ${profile.email}`}>
            {profile.name}
          </span>
          <span className={statusClass} title={statusTitle}>
            {statusText}
          </span>
        </span>
        <button
          type="button"
          className="sync-button"
          onClick={() => void sync.syncNow()}
          disabled={syncing}
          title="Back up this device's items to your Google Drive and get items from your other devices"
        >
          <RefreshIcon width={15} height={15} className={syncing ? "spin" : undefined} />
          {syncing ? "Syncing" : "Sync"}
        </button>
        <button type="button" className="icon-button" onClick={openSignOut} aria-label="Sign out" title="Sign out">
          <LogOutIcon width={16} height={16} />
        </button>
      </div>
      {signOutDialog}
    </div>
  );
}
