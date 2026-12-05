import type { Item } from '../types/item';
import { formatDateTime } from '../utils/date';
import { BoxIcon } from './icons';

interface LocationDetailViewProps {
  items: Item[];
}

// The items in one location, as a simple list that reads well at any width
// (the Edit/Delete actions live in the dialog footer, see App).
export function LocationDetailView({ items }: LocationDetailViewProps) {
  if (items.length === 0) {
    return (
      <div className="empty-state">
        <BoxIcon width={32} height={32} />
        <p>No items in this location.</p>
      </div>
    );
  }

  return (
    <ul className="item-list">
      {items.map((item) => (
        <li className="item-list-row" key={item.id}>
          <span className="item-list-name">{item.itemName}</span>
          <code className="serial-badge">{item.serialNumber}</code>
          <span className="item-list-meta text-muted">Added {formatDateTime(item.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}
