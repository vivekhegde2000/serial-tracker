import type { Item } from '../types/item';

export interface LocationGroup {
  location: string;
  items: Item[];
}

// Groups sharing an empty location string are bucketed together and sorted
// to the end, since "no location" isn't a real place to alphabetize against.
export function groupItemsByLocation(items: Item[]): LocationGroup[] {
  const map = new Map<string, Item[]>();
  for (const item of items) {
    const key = item.location;
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }

  const groups = Array.from(map.entries()).map(([location, groupItems]) => ({
    location,
    items: groupItems,
  }));

  groups.sort((a, b) => {
    if (!a.location && !b.location) return 0;
    if (!a.location) return 1;
    if (!b.location) return -1;
    return a.location.localeCompare(b.location, undefined, { sensitivity: 'base' });
  });

  return groups;
}
