import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Item, ItemInput } from '../types/item';

export function useItems() {
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), [], []);

  const findBySerialNumber = useCallback(
    async (serialNumber: string, excludeId?: string): Promise<Item | undefined> => {
      const match = await db.items.where('serialNumber').equals(serialNumber).first();
      if (match && match.id === excludeId) return undefined;
      return match;
    },
    [],
  );

  const addItem = useCallback(async (input: ItemInput): Promise<Item> => {
    const now = new Date().toISOString();
    const item: Item = {
      id: crypto.randomUUID(),
      itemName: input.itemName.trim(),
      serialNumber: input.serialNumber.trim(),
      location: input.location.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await db.items.add(item);
    return item;
  }, []);

  const updateItem = useCallback(async (id: string, input: ItemInput): Promise<void> => {
    await db.items.update(id, {
      itemName: input.itemName.trim(),
      serialNumber: input.serialNumber.trim(),
      location: input.location.trim(),
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const deleteItem = useCallback(async (id: string): Promise<void> => {
    await db.items.delete(id);
  }, []);

  return {
    items: items ?? [],
    isLoading: items === undefined,
    findBySerialNumber,
    addItem,
    updateItem,
    deleteItem,
  };
}
