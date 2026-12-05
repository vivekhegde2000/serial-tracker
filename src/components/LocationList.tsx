import type { LocationGroup } from '../utils/location';
import { plural } from '../utils/text';
import { BoxIcon, ChevronRightIcon, MapPinIcon, PencilIcon, TrashIcon } from './icons';

interface LocationListProps {
  groups: LocationGroup[];
  emptyMessage: string;
  onView: (location: string) => void;
  onEdit: (location: string) => void;
  onDelete: (location: string) => void;
}

// Each location is one large tap target that opens its detail view, which
// has Edit and Delete (in thumb reach on phones). Wider screens also get
// quick Edit/Delete buttons on the row itself.
export function LocationList({ groups, emptyMessage, onView, onEdit, onDelete }: LocationListProps) {
  if (groups.length === 0) {
    return (
      <div className="empty-state">
        <BoxIcon width={32} height={32} />
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="location-list">
      {groups.map((group) => {
        const label = group.location || 'No location';
        const preview = group.items.map((item) => item.itemName).join(', ');
        return (
          <li className="location-row" key={group.location || '__none__'}>
            <button
              type="button"
              className="location-row-main"
              onClick={() => onView(group.location)}
              aria-label={`${label}, ${plural(group.items.length, 'item')}: ${preview}`}
            >
              <span className="location-row-icon" aria-hidden="true">
                <MapPinIcon width={18} height={18} />
              </span>
              <span className="location-row-text">
                <span className={group.location ? 'location-row-name' : 'location-row-name text-muted'}>{label}</span>
                <span className="location-row-preview">{preview}</span>
              </span>
              <span className="count-badge" aria-hidden="true">
                {group.items.length}
              </span>
              <ChevronRightIcon className="location-row-chevron" width={18} height={18} />
            </button>
            <div className="location-row-actions">
              <button
                type="button"
                className="icon-button"
                onClick={() => onEdit(group.location)}
                aria-label={`Edit ${label}`}
                title="Edit"
              >
                <PencilIcon width={16} height={16} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                onClick={() => onDelete(group.location)}
                aria-label={`Delete ${label}`}
                title="Delete"
              >
                <TrashIcon width={16} height={16} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
