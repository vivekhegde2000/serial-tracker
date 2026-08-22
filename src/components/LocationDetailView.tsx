import type { Item } from '../types/item';
import { formatDateTime } from '../utils/date';
import { BoxIcon, PencilIcon } from './icons';

interface LocationDetailViewProps {
  items: Item[];
  onEditRequest: () => void;
}

export function LocationDetailView({ items, onEditRequest }: LocationDetailViewProps) {
  return (
    <div className="location-detail">
      <div className="location-detail-head">
        <span className="count-badge">
          {items.length} item{items.length === 1 ? '' : 's'}
        </span>
        <button type="button" className="secondary" onClick={onEditRequest}>
          <PencilIcon width={16} height={16} /> Edit
        </button>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <BoxIcon width={32} height={32} />
          <p>No items in this location.</p>
        </div>
      ) : (
        <div className="item-table-wrap">
          <table className="item-table">
            <thead>
              <tr>
                <th>Item name</th>
                <th>Serial number</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td data-label="Item name">{item.itemName}</td>
                  <td data-label="Serial number">
                    <code className="serial-badge">{item.serialNumber}</code>
                  </td>
                  <td data-label="Created">{formatDateTime(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
