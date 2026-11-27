import type { Item } from "../types/item";

// Merges two snapshots of the same item set -- typically this device's
// local copy and the copy last written to Drive -- into one reconciled
// list. Pure and I/O-free by design: last-write-wins per item id, decided
// purely by comparing `updatedAt`. A soft-delete is just an update that
// bumps `updatedAt`, so "a newer delete beats an older edit" and "a newer
// edit resurrects an older delete" both fall out of this one rule without
// special-casing `deletedAt` -- no separate tombstone logic needed here.
// An item present on only one side is kept as-is. Ties keep the local
// version, an arbitrary but deterministic and stable choice.
export function mergeItems(local: Item[], remote: Item[]): Item[] {
  const byId = new Map<string, Item>();

  for (const item of local) {
    byId.set(item.id, item);
  }

  for (const remoteItem of remote) {
    const localItem = byId.get(remoteItem.id);
    if (!localItem || remoteItem.updatedAt > localItem.updatedAt) {
      byId.set(remoteItem.id, remoteItem);
    }
  }

  return Array.from(byId.values());
}
