import type { Item } from '../types/item';
import { formatDateTime } from '../utils/date';
import { BoxIcon, PencilIcon, TrashIcon } from './icons';

interface ItemTableProps {
  items: Item[];
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export function ItemTable({ items, onEdit, onDelete }: ItemTableProps) {
  if (items.length === 0) {
    return (
      <div className="empty-state">
        <BoxIcon width={32} height={32} />
        <p>No items yet. Add your first item above.</p>
      </div>
    );
  }

  return (
    <div className="item-table-wrap">
      <table className="item-table">
        <thead>
          <tr>
            <th>Item name</th>
            <th>Serial number</th>
            <th>Location</th>
            <th>Created</th>
            <th aria-label="Actions"></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td data-label="Item name">{item.itemName}</td>
              <td data-label="Serial number">
                <code className="serial-badge">{item.serialNumber}</code>
              </td>
              <td data-label="Location">
                {item.location || <span className="text-muted">—</span>}
              </td>
              <td data-label="Created">{formatDateTime(item.createdAt)}</td>
              <td data-label="Actions" className="row-actions">
                <button type="button" className="icon-button" onClick={() => onEdit(item)} aria-label={`Edit ${item.itemName}`}>
                  <PencilIcon width={16} height={16} />
                </button>
                <button
                  type="button"
                  className="icon-button danger"
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.itemName}`}
                >
                  <TrashIcon width={16} height={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
