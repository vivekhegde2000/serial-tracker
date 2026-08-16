import Papa from 'papaparse';
import type { Item } from '../types/item';
import { formatDateForExport } from '../utils/date';
import { DownloadIcon } from './icons';

interface ExportButtonProps {
  filteredItems: Item[];
  allItems: Item[];
}

function downloadCsv(items: Item[], suffix: string) {
  const rows = items.map((item) => ({
    'Item name': item.itemName,
    'Serial number': item.serialNumber,
    Location: item.location,
    'Created at (local time)': formatDateForExport(item.createdAt),
  }));
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `items-${suffix}-${date}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportButton({ filteredItems, allItems }: ExportButtonProps) {
  const isFiltered = filteredItems.length !== allItems.length;

  return (
    <div className="export-actions">
      <button
        type="button"
        className="secondary"
        disabled={filteredItems.length === 0}
        onClick={() => downloadCsv(filteredItems, isFiltered ? 'filtered' : 'all')}
      >
        <DownloadIcon width={16} height={16} />
        Export {isFiltered ? `filtered (${filteredItems.length})` : `CSV (${filteredItems.length})`}
      </button>
      {isFiltered && (
        <button type="button" className="secondary" onClick={() => downloadCsv(allItems, 'all')}>
          <DownloadIcon width={16} height={16} />
          Export all ({allItems.length})
        </button>
      )}
    </div>
  );
}
