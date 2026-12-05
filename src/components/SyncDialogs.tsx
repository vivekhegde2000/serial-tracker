import { useState } from 'react';
import type { PendingAccountSwitch } from '../sync/useDriveSync';
import type { SyncMode } from '../sync/syncEngine';
import { plural } from '../utils/text';
import { Dialog } from './Dialog';

const GOOGLE_PERMISSIONS_URL = 'https://myaccount.google.com/permissions';

interface AccountSwitchDialogProps {
  pending: PendingAccountSwitch;
  /** Changes that aren't in `pending.from`'s Drive, which "replace" would lose. */
  unsyncedChanges: number;
  onChoose: (mode: SyncMode) => Promise<void>;
  onCancel: () => void;
}

export function AccountSwitchDialog({ pending, unsyncedChanges, onChoose, onCancel }: AccountSwitchDialogProps) {
  const canReplace = unsyncedChanges === 0;
  return (
    <Dialog
      title="Different Google account"
      onClose={onCancel}
      footer={
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      }
    >
      <div className="dialog-stack">
        <p>
          The items on this device were last synced with <strong>{pending.from}</strong>. You&apos;re now signed in
          as <strong>{pending.to}</strong>. What should happen to them?
        </p>
        <div className="choice-list">
          <button type="button" className="secondary choice-button" onClick={() => onChoose('merge')}>
            <span className="choice-title">Merge into {pending.to}</span>
            <span className="choice-description">
              Keep this device&apos;s items and add them to {pending.to}&apos;s Google Drive.
            </span>
          </button>
          <button
            type="button"
            className="secondary choice-button"
            onClick={() => onChoose('replace-local')}
            disabled={!canReplace}
          >
            <span className="choice-title">Replace with {pending.to}&apos;s items</span>
            <span className="choice-description">
              Remove the items on this device and load {pending.to}&apos;s items instead. They stay in{' '}
              {pending.from}&apos;s Google Drive.
            </span>
          </button>
        </div>
        {!canReplace && (
          <p className="dialog-warning">
            {plural(unsyncedChanges, 'change')} on this device {unsyncedChanges === 1 ? "isn't" : "aren't"} in{' '}
            {pending.from}&apos;s Google Drive yet, so replacing would lose {unsyncedChanges === 1 ? 'it' : 'them'}.
            Merge instead, or sign in as {pending.from} and sync first.
          </p>
        )}
      </div>
    </Dialog>
  );
}

interface SignOutDialogProps {
  /** Changes not in the signed-in account's Drive. */
  unsyncedCount: number;
  /** Changes not in any account's Drive (what removing local data would lose). */
  unsyncedSinceLastSync: number;
  hasLocalItems: boolean;
  syncing: boolean;
  onConfirm: (removeLocalData: boolean) => Promise<void>;
  onCancel: () => void;
}

export function SignOutDialog({
  unsyncedCount,
  unsyncedSinceLastSync,
  hasLocalItems,
  syncing,
  onConfirm,
  onCancel,
}: SignOutDialogProps) {
  const [removeLocal, setRemoveLocal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canRemove = unsyncedSinceLastSync === 0;
  const removing = removeLocal && canRemove;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(removing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Sign out of Google"
      onClose={onCancel}
      footer={
        <>
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className={removing ? 'danger' : undefined}
              onClick={confirm}
              disabled={busy || syncing}
            >
              {removing ? 'Remove items and sign out' : 'Sign out'}
            </button>
          </div>
        </>
      }
    >
      <div className="dialog-stack">
        <p>
          Your items stay on this device, and the synced copy stays in your Google Drive. Sign in again any time to
          keep syncing.
        </p>
        {unsyncedCount > 0 && (
          <p className="dialog-warning">
            {plural(unsyncedCount, 'change')} on this device {unsyncedCount === 1 ? "hasn't" : "haven't"} been synced
            to your Google Drive yet. Cancel and tap Sync first if you want {unsyncedCount === 1 ? 'it' : 'them'}{' '}
            backed up.
          </p>
        )}
        {hasLocalItems && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={removing}
              disabled={!canRemove}
              onChange={(e) => setRemoveLocal(e.target.checked)}
            />
            <span>
              Also remove all items from this device
              <span className="checkbox-hint">
                {canRemove
                  ? 'For shared devices. Your Google Drive copy is kept.'
                  : 'Available once everything on this device has been synced, so nothing is lost.'}
              </span>
            </span>
          </label>
        )}
        <p className="dialog-note text-muted">
          Signing out doesn&apos;t remove this app&apos;s access to your Google account. To do that, visit{' '}
          <a href={GOOGLE_PERMISSIONS_URL} target="_blank" rel="noreferrer">
            Google Account permissions
          </a>
          .
        </p>
      </div>
    </Dialog>
  );
}
