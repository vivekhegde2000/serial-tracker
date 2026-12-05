import { isGoogleAuthConfigured } from '../auth/useGoogleAuth';
import { useGoogleAccount } from '../auth/googleAuthContext';
import { useSync } from '../sync/syncContext';
import { hasPendingChanges, syncStatusText } from '../sync/syncStatus';
import { DownloadIcon, PlusIcon, RefreshIcon } from './icons';

interface MobileActionBarProps {
  onAdd: () => void;
  onExport: () => void;
  exportDisabled: boolean;
  /** Slid out of the way, e.g. while the on-screen keyboard is up for search. */
  hidden: boolean;
}

// Phones only: the app's main actions, pinned to the bottom of the screen
// where a thumb can reach them.
export function MobileActionBar({ onAdd, onExport, exportDisabled, hidden }: MobileActionBarProps) {
  const { profile } = useGoogleAccount();
  const sync = useSync();
  const showSync = isGoogleAuthConfigured && profile !== null;
  const syncing = sync.status === 'syncing';

  return (
    <nav className={hidden ? 'action-bar action-bar-hidden' : 'action-bar'} aria-label="Main actions" aria-hidden={hidden}>
      <button
        type="button"
        className="action-bar-button"
        onClick={onExport}
        disabled={exportDisabled}
        tabIndex={hidden ? -1 : undefined}
      >
        <DownloadIcon width={20} height={20} />
        <span>Export</span>
      </button>
      <button type="button" className="action-bar-primary" onClick={onAdd} tabIndex={hidden ? -1 : undefined}>
        <PlusIcon width={20} height={20} />
        Add items
      </button>
      {showSync && (
        <button
          type="button"
          className="action-bar-button"
          onClick={() => void sync.syncNow()}
          disabled={syncing}
          aria-label={`Sync with Google Drive. ${syncStatusText(sync)}`}
          tabIndex={hidden ? -1 : undefined}
        >
          <span className="action-bar-icon">
            <RefreshIcon width={20} height={20} className={syncing ? 'spin' : undefined} />
            {hasPendingChanges(sync) && <span className="status-dot" aria-hidden="true" />}
          </span>
          <span>{syncing ? 'Syncing' : 'Sync'}</span>
        </button>
      )}
    </nav>
  );
}
