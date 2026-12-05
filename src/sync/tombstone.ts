import type { Item } from "../types/item";

// A deleted item is kept as a "tombstone" so the delete can reach other
// devices on sync, but only its id and timestamps are needed for that: the
// merge compares `updatedAt`, and a later edit that resurrects the item
// carries its own full data. Blanking the details means a deleted item's
// name, serial number and location don't linger on the device or in the
// Drive sync file.
export function toTombstone<T extends Item>(item: T): T {
  return { ...item, itemName: "", serialNumber: "", location: "" };
}

// Applies toTombstone to every deleted item in a list and leaves active ones
// untouched. Used on sync so tombstones written before scrubbing existed
// (locally or by another device) are cleaned up on both sides.
export function scrubTombstones(items: Item[]): Item[] {
  return items.map((item) =>
    item.deletedAt && (item.itemName || item.serialNumber || item.location) ? toTombstone(item) : item,
  );
}
