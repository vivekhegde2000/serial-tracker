import type { Item } from '../types/item';

export interface LocationGroup {
  location: string;
  items: Item[];
}

// Groups are ordered newest-first by the most recently *created* item in
// each one, so adding an item brings its location to the top, while editing
// existing items (which only bumps `updatedAt`) never reorders the list.
// createdAt is always an ISO-8601 UTC string from toISOString(), so plain
// string comparison is chronological.
export function groupItemsByLocation(items: Item[]): LocationGroup[] {
  const map = new Map<string, { items: Item[]; latestCreatedAt: string }>();
  for (const item of items) {
    const bucket = map.get(item.location);
    if (bucket) {
      bucket.items.push(item);
      if (item.createdAt > bucket.latestCreatedAt) bucket.latestCreatedAt = item.createdAt;
    } else {
      map.set(item.location, { items: [item], latestCreatedAt: item.createdAt });
    }
  }

  return Array.from(map.entries())
    .sort(([locationA, a], [locationB, b]) => {
      if (a.latestCreatedAt !== b.latestCreatedAt) {
        return a.latestCreatedAt > b.latestCreatedAt ? -1 : 1;
      }
      return locationA.localeCompare(locationB, undefined, { sensitivity: 'base' });
    })
    .map(([location, group]) => ({ location, items: group.items }));
}
