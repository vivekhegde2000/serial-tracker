import Dexie, { type EntityTable } from 'dexie';
import type { Item } from '../types/item';

export const db = new Dexie('item-serial-tracker') as Dexie & {
  items: EntityTable<Item, 'id'>;
};

db.version(1).stores({
  items: 'id, itemName, serialNumber, location, createdAt',
});
