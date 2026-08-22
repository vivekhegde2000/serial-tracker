import type { LocationGroup } from '../utils/location';
import { BoxIcon, EyeIcon, MapPinIcon, PencilIcon, TrashIcon } from './icons';

interface LocationListProps {
  groups: LocationGroup[];
  onView: (location: string) => void;
  onEdit: (location: string) => void;
  onDelete: (location: string) => void;
}

export function LocationList({ groups, onView, onEdit, onDelete }: LocationListProps) {
  if (groups.length === 0) {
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
            <th>Location</th>
            <th>Items</th>
            <th aria-label="Actions"></th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => {
            const label = group.location || 'No location';
            return (
              <tr key={group.location || '__none__'}>
                <td data-label="Location">
                  <span className="location-name">
                    <MapPinIcon width={16} height={16} />
                    {group.location || <span className="text-muted">No location</span>}
                  </span>
                </td>
                <td data-label="Items">
                  <span className="count-badge">{group.items.length}</span>
                </td>
                <td data-label="Actions" className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => onView(group.location)}
                    aria-label={`View ${label}`}
                  >
                    <EyeIcon width={16} height={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => onEdit(group.location)}
                    aria-label={`Edit ${label}`}
                  >
                    <PencilIcon width={16} height={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => onDelete(group.location)}
                    aria-label={`Delete ${label}`}
                  >
                    <TrashIcon width={16} height={16} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
