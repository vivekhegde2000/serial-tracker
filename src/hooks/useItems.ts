import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Item, ItemRowInput } from '../types/item';
import { toTombstone } from '../sync/tombstone';
import { nextUpdatedAt } from '../utils/timestamps';

// Soft-deletes `item` in place (inside a Dexie modify callback): marks it
// deleted and blanks its details, keeping only what sync needs to pass the
// delete on to other devices (see toTombstone).
function markDeleted(item: Item, nowMs: number): void {
  const updatedAt = nextUpdatedAt(item.updatedAt, nowMs);
  Object.assign(item, toTombstone(item), { deletedAt: updatedAt, updatedAt });
}

export function useItems() {
  const items = useLiveQuery(
    () =>
      db.items
        .orderBy('createdAt')
        .reverse()
        .filter((item) => !item.deletedAt)
        .toArray(),
    [],
    [],
  );

  const findBySerialNumber = useCallback(
    async (serialNumber: string, excludeId?: string): Promise<Item | undefined> => {
      const match = await db.items
        .where('serialNumber')
        .equals(serialNumber)
        .filter((item) => !item.deletedAt)
        .first();
      if (match && match.id === excludeId) return undefined;
      return match;
    },
    [],
  );

  // Upserts a batch of item rows under one location in a single transaction:
  // rows with an id are updated in place, rows without one are inserted, and
  // any ids in removedIds are soft-deleted. This covers both "add items to a
  // new location" (all rows new, no removals) and "edit a location" (a mix
  // of updates/inserts/removals) with one code path.
  //
  // Every changed row's updatedAt comes from nextUpdatedAt, so the change
  // wins the next sync even if this device's clock is behind the one that
  // wrote the previous version.
  const saveLocationRows = useCallback(
    async (location: string, rows: ItemRowInput[], removedIds: string[] = []): Promise<void> => {
      const nowMs = Date.now();
      const trimmedLocation = location.trim();
      // Each new row gets its own createdAt, 1ms apart in entry order. With
      // one shared timestamp, rows saved together tie on createdAt, and the
      // newest-first lists then order them by random UUID instead.
      let newRowIndex = 0;

      await db.transaction('rw', db.items, async () => {
        if (removedIds.length) {
          await db.items
            .where('id')
            .anyOf(removedIds)
            .modify((item) => markDeleted(item, nowMs));
        }
        for (const row of rows) {
          const itemName = row.itemName.trim();
          const serialNumber = row.serialNumber.trim();
          const existing = row.id ? await db.items.get(row.id) : undefined;
          if (existing) {
            // deletedAt is cleared too: if a sync deleted this item while the
            // edit form was open, saving the edit brings it back, the same
            // "newer edit beats older delete" rule the sync merge uses.
            await db.items.update(existing.id, {
              itemName,
              serialNumber,
              location: trimmedLocation,
              updatedAt: nextUpdatedAt(existing.updatedAt, nowMs),
              deletedAt: null,
            });
          } else {
            const createdAt = new Date(nowMs + newRowIndex++).toISOString();
            await db.items.add({
              id: crypto.randomUUID(),
              itemName,
              serialNumber,
              location: trimmedLocation,
              createdAt,
              updatedAt: createdAt,
              deletedAt: null,
            });
          }
        }
      });
    },
    [],
  );

  const deleteLocation = useCallback(async (location: string): Promise<void> => {
    const nowMs = Date.now();
    await db.items
      .where('location')
      .equals(location)
      .filter((item) => !item.deletedAt)
      .modify((item) => markDeleted(item, nowMs));
  }, []);

  return {
    items: items ?? [],
    isLoading: items === undefined,
    findBySerialNumber,
    saveLocationRows,
    deleteLocation,
  };
}
