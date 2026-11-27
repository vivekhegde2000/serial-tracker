import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Item, ItemRowInput } from '../types/item';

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
  const saveLocationRows = useCallback(
    async (location: string, rows: ItemRowInput[], removedIds: string[] = []): Promise<void> => {
      const now = new Date().toISOString();
      const trimmedLocation = location.trim();

      await db.transaction('rw', db.items, async () => {
        if (removedIds.length) {
          await db.items
            .where('id')
            .anyOf(removedIds)
            .modify({ deletedAt: now, updatedAt: now });
        }
        for (const row of rows) {
          const itemName = row.itemName.trim();
          const serialNumber = row.serialNumber.trim();
          if (row.id) {
            await db.items.update(row.id, {
              itemName,
              serialNumber,
              location: trimmedLocation,
              updatedAt: now,
            });
          } else {
            await db.items.add({
              id: crypto.randomUUID(),
              itemName,
              serialNumber,
              location: trimmedLocation,
              createdAt: now,
              updatedAt: now,
              deletedAt: null,
            });
          }
        }
      });
    },
    [],
  );

  const deleteLocation = useCallback(async (location: string): Promise<void> => {
    const now = new Date().toISOString();
    await db.items
      .where('location')
      .equals(location)
      .filter((item) => !item.deletedAt)
      .modify({ deletedAt: now, updatedAt: now });
  }, []);

  return {
    items: items ?? [],
    isLoading: items === undefined,
    findBySerialNumber,
    saveLocationRows,
    deleteLocation,
  };
}
