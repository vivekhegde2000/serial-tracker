import { isGoogleAuthConfigured } from '../auth/useGoogleAuth';
import type { Item } from '../types/item';
import { plural } from '../utils/text';
import { Dialog } from './Dialog';
import { ExportButton } from './ExportButton';
import { ExportToSheetButton } from './ExportToSheetButton';

interface ExportSheetProps {
  filteredItems: Item[];
  allItems: Item[];
  onClose: () => void;
}

// Phones: the export options, opened from the bottom bar instead of taking
// up space above the list.
export function ExportSheet({ filteredItems, allItems, onClose }: ExportSheetProps) {
  const isFiltered = filteredItems.length !== allItems.length;

  return (
    <Dialog
      title="Export"
      onClose={onClose}
      footer={
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <div className="dialog-stack export-sheet">
        <p className="text-muted">
          {isFiltered
            ? `Your search matches ${plural(filteredItems.length, 'item')} of ${allItems.length}.`
            : `${plural(allItems.length, 'item')} in total.`}
        </p>
        <section className="export-sheet-section">
          <h3>CSV file</h3>
          <p className="text-muted">Downloads a file to this device. Opens in Excel, Numbers or Google Sheets.</p>
          <ExportButton filteredItems={filteredItems} allItems={allItems} />
        </section>
        {isGoogleAuthConfigured && (
          <section className="export-sheet-section">
            <h3>Google Sheets</h3>
            <p className="text-muted">
              Creates a new spreadsheet in your Google Drive. It&apos;s a snapshot: later changes aren&apos;t added
              to it.
            </p>
            <ExportToSheetButton filteredItems={filteredItems} allItems={allItems} />
          </section>
        )}
      </div>
    </Dialog>
  );
}
